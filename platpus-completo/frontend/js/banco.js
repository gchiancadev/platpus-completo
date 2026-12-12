/* Camada de acesso a dados do PlatPlus.
   Dados principais: Frontend -> API REST Spring Boot -> PostgreSQL (hospedado no Supabase).
   Tarefas, notificações e auditoria permanecem temporariamente no navegador,
   pois seus endpoints Java ainda não foram implementados.
*/
const Banco = (() => {
  const CFG = PLASTPLUS_CONFIG;
  const modo = "java";
  const API = CFG.apiBaseUrl.replace(/\/$/, "");
  const SESSAO = "platplus-sessao-java";
  const AUX = "platplus-auxiliares-java";
  const AUX_COLECOES = ["tarefas", "notificacoes", "auditoria"];
  let iniciado = null;
  let perfilCache = null;

  const perfisParaApi = {
    coordenador: "SUPERVISOR", gestor_geral: "PMO", gestor: "GESTOR", colaborador: "ESTAGIARIO",
    SUPERVISOR: "SUPERVISOR", PMO: "PMO", GESTOR: "GESTOR", ESTAGIARIO: "ESTAGIARIO"
  };
  const perfisDoApi = { SUPERVISOR: "coordenador", PMO: "gestor_geral", GESTOR: "gestor", ESTAGIARIO: "colaborador" };
  const statusParaApi = { ativo: "ATIVO", pendente: "PENDENTE", recusado: "BLOQUEADO", bloqueado: "BLOQUEADO" };
  const statusDoApi = { ATIVO: "ativo", PENDENTE: "pendente", BLOQUEADO: "recusado" };
  const setorProjetoParaApi = { estagio: "ESTAGIO", pmo: "PMO", ti: "TI", secretaria: "SECRETARIA" };
  const prioridadeParaApi = { baixa: "BAIXA", media: "MEDIA", alta: "ALTA", urgente: "URGENTE" };
  const etapaParaApi = { "a-fazer": "A_FAZER", iniciado: "EM_ANDAMENTO", "pendente-aprovacao": "EM_REVISAO", concluido: "CONCLUIDA" };

  async function requisitar(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    let response;
    try {
      response = await fetch(`${API}${path}`, { ...options, headers });
    } catch {
      throw new Error(`Não foi possível conectar à API Java em ${API}. Confira se o Spring Boot está em execução.`);
    }
    if (response.status === 204) return null;
    const texto = await response.text();
    let corpo = null;
    try { corpo = texto ? JSON.parse(texto) : null; } catch { corpo = texto; }
    if (!response.ok) {
      const mensagem = corpo?.mensagens?.join(" ") || corpo?.mensagem || corpo?.message || corpo?.erro || (typeof corpo === "string" ? corpo : "");
      throw new Error(mensagem || `Erro HTTP ${response.status} ao acessar a API.`);
    }
    return corpo;
  }

  function hora(valor) { return valor ? String(valor).slice(0, 5) : ""; }
  function turnoPorHorario(inicio, fim) {
    if (!inicio || !fim) return null;
    const h = Number(String(inicio).slice(0, 2));
    if (h >= 18) return "N1";
    if (h < 6) return "N2";
    if (h >= 12) return "VESPERTINO";
    return "MATUTINO";
  }


  function lerAux() {
    try { return JSON.parse(localStorage.getItem(AUX)) || {}; } catch { return {}; }
  }
  function gravarAux(dados) { localStorage.setItem(AUX, JSON.stringify(dados)); }
  function listarAux(colecao) { return (lerAux()[colecao] || []).map(x => ({ ...x })); }
  function salvarAux(colecao, dados, id) {
    const tudo = lerAux(); tudo[colecao] ||= [];
    const novoId = id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
    const i = tudo[colecao].findIndex(x => x.id === novoId);
    if (i >= 0) tudo[colecao][i] = { ...tudo[colecao][i], ...dados, id: novoId };
    else tudo[colecao].push({ ...dados, id: novoId });
    gravarAux(tudo); return novoId;
  }
  function removerAux(colecao, id) {
    const tudo = lerAux(); tudo[colecao] = (tudo[colecao] || []).filter(x => x.id !== id); gravarAux(tudo);
  }

  function mapSetor(s) { return { id: s.id, nome: s.nome, sigla: s.sigla, descricao: s.descricao || "", ativo: s.ativo !== false }; }
  function mapUsuario(u, grupos = [], projetos = []) {
    const grupo = grupos.find(g => (g.membros || []).includes(u.id) || g.lider === u.id);
    const projetoIds = projetos.filter(p => p.responsavelId === u.id || p.mentorId === u.id || p.liderPmoId === u.id || (p.supervisoresIds || []).includes(u.id) || p.grupoId === grupo?.id).map(p => p.id);
    return {
      id: u.id, ra: u.ra, nome: u.nome, email: u.email, telefone: u.telefone || "",
      papel: perfisDoApi[u.perfil] || "colaborador", area: u.setorId || "", areaNome: u.setorNome || "",
      titulo: u.titulo || "", turnoInicio: hora(u.turnoInicio),
      turnoFim: hora(u.turnoFim), grupoId: grupo?.id || "", projetoIds: [...new Set([...(u.projetoIds || []), ...projetoIds])],
      status: statusDoApi[u.statusCadastro] || "pendente", trocarSenha: false,
    };
  }
  function mapSprint(s) {
    return { id: s.id, numero: s.numero, nome: s.sprintName, inicio: s.dataInicio ? String(s.dataInicio).slice(0, 10) : "", fim: s.dataFim ? String(s.dataFim).slice(0, 10) : "", statusSprint: s.statusSprint || "NAO_INICIADA" };
  }
  async function sprintsDoProjeto(projetoId) {
    const lista = await requisitar(`/sprint/projeto/${encodeURIComponent(projetoId)}`);
    return lista.map(mapSprint).map(s => ({ numero: s.numero, inicio: s.inicio, fim: s.fim, id: s.id, statusSprint: s.statusSprint }));
  }
  function parseArquivos(json) { try { return json ? JSON.parse(json) : []; } catch { return []; } }
  function mapProjeto(p, sprints = []) {
    return {
      id: p.id, codigo: Number(p.id_desafio) || p.id_desafio || "", nome: p.nome,
      setor: p.setorId || "", setorNome: p.setorNome || "", inicio: p.dataInicio || "",
      prazo: p.prazo ? String(p.prazo).slice(0, 10) : "", gestorId: p.responsavelId || "",
      responsavel: "", liderPmoId: p.liderPmoId || "", mentorId: p.mentorId || "",
      grupoId: p.grupoId || "", descricao: p.descricao || "", pastaDrive: p.pastaDrive || "",
      arquivos: parseArquivos(p.arquivosJson), sprints,
      supervisoresIds: p.supervisoresIds || [], statusApi: p.status || "PLANEJADO",
    };
  }

  async function listarUsuariosRaw() { return requisitar("/usuarios"); }
  async function listarGruposRaw() { return requisitar("/grupos"); }
  async function listarProjetosRaw() { return requisitar("/projetos"); }

  async function listar(colecao) {
    await iniciar();
    if (AUX_COLECOES.includes(colecao)) return listarAux(colecao);
    if (colecao === "setores") return (await requisitar("/setores")).map(mapSetor);
    if (colecao === "projetos") {
      const [raw, usuarios] = await Promise.all([listarProjetosRaw(), listarUsuariosRaw()]);
      return Promise.all(raw.map(async p => {
        const projeto = mapProjeto(p, await sprintsDoProjeto(p.id));
        projeto.responsavel = usuarios.find(u => u.id === p.responsavelId)?.nome || "";
        return projeto;
      }));
    }
    if (colecao === "grupos") {
      const [grupos, projetos] = await Promise.all([listarGruposRaw(), listarProjetosRaw()]);
      return grupos.map(g => ({ id: g.id, nome: g.nome, liderId: g.lider, capacidade: g.capacidade, membros: g.membros || [], projetoId: projetos.find(p => p.grupoId === g.id)?.id || "" }));
    }
    if (colecao === "usuarios") {
      const [usuarios, grupos, projetos] = await Promise.all([listarUsuariosRaw(), listarGruposRaw(), listarProjetosRaw()]);
      return usuarios.map(u => mapUsuario(u, grupos, projetos));
    }
    throw new Error(`Coleção desconhecida: ${colecao}`);
  }

  async function obter(colecao, id) {
    if (!id) return null;
    const lista = await listar(colecao);
    return lista.find(x => x.id === id) || null;
  }

  function payloadUsuario(u) {
    return {
      ra: u.ra, nome: u.nome, email: u.email, telefone: u.telefone || null,
      perfil: perfisParaApi[u.papel] || u.papel,
      setorId: u.area || null, turno: turnoPorHorario(u.turnoInicio, u.turnoFim),
      titulo: u.titulo || null, turnoInicio: u.turnoInicio || null, turnoFim: u.turnoFim || null,
      statusCadastro: statusParaApi[u.status] || "PENDENTE",
      projetoIds: u.projetoIds || [],
    };
  }
  async function salvarUsuario(dados, id) {
    const usuarios = await listar("usuarios");
    const atual = id ? usuarios.find(u => u.id === id) : null;
    const completo = { ...(atual || {}), ...dados };
    if (atual && dados.email && dados.email.toLowerCase() !== atual.email.toLowerCase()) {
      throw new Error("O e-mail institucional não pode ser alterado.");
    }
    if (atual) {
      // Confere antes da atualização se um líder possui substituto no grupo.
      const gruposRaw = await listarGruposRaw();
      const lideraGrupo = gruposRaw.find(g => g.lider === atual.id && (completo.grupoId || "") !== g.id);
      if (lideraGrupo && !usuarios.some(u => u.id !== atual.id && u.grupoId === lideraGrupo.id && u.status === "ativo" && u.papel === "colaborador")) {
        throw new Error(`O ${lideraGrupo.nome} precisa ter outro Estagiário para assumir a liderança antes da saída do líder atual.`);
      }
      await requisitar(`/usuarios/${encodeURIComponent(atual.ra)}`, { method: "PUT", body: JSON.stringify(payloadUsuario(completo)) });
      // Mantém a associação do integrante no relacionamento grupo_membros do backend.
      const grupoAnterior = gruposRaw.find(g => (g.membros || []).includes(atual.id));
      const grupoNovoId = completo.grupoId || "";
      if (grupoAnterior && grupoAnterior.id !== grupoNovoId) {
        await requisitar(`/grupos/${grupoAnterior.id}`, { method: "PUT", body: JSON.stringify({ nome: grupoAnterior.nome, liderId: grupoAnterior.lider, capacidade: grupoAnterior.capacidade, membroIds: (grupoAnterior.membros || []).filter(x => x !== atual.id) }) });
      }
      if (grupoNovoId) {
        const grupoNovo = gruposRaw.find(g => g.id === grupoNovoId);
        if (grupoNovo && !(grupoNovo.membros || []).includes(atual.id)) {
          await requisitar(`/grupos/${grupoNovoId}`, { method: "PUT", body: JSON.stringify({ nome: grupoNovo.nome, liderId: grupoNovo.lider, capacidade: grupoNovo.capacidade, membroIds: [...(grupoNovo.membros || []), atual.id] }) });
        }
      }
      return atual.id;
    }
    const criado = await requisitar("/usuarios", { method: "POST", body: JSON.stringify(payloadUsuario(completo)) });
    if (completo.grupoId) {
      const gruposRaw = await listarGruposRaw();
      const grupo = gruposRaw.find(g => g.id === completo.grupoId);
      if (grupo && !(grupo.membros || []).includes(criado.id)) {
        await requisitar(`/grupos/${grupo.id}`, { method: "PUT", body: JSON.stringify({ nome: grupo.nome, liderId: grupo.lider, capacidade: grupo.capacidade, membroIds: [...(grupo.membros || []), criado.id] }) });
      }
    }
    return criado.id;
  }

  function payloadProjeto(p) {
    const prazo = p.prazo ? `${String(p.prazo).slice(0,10)}T23:59:00` : null;
    return {
      id_desafio: p.codigo != null ? String(p.codigo) : null,
      nome: p.nome, setorId: p.setor || null, setorProjeto: setorProjetoParaApi[p.setorProjeto] || "ESTAGIO",
      dataInicio: p.inicio || null, prazo,
      responsavelId: p.gestorId || null, mentorId: p.mentorId || null, liderPmoId: p.liderPmoId || null,
      grupoId: p.grupoId || null, supervisoresIds: p.supervisoresIds || [], descricao: p.descricao || "",
      pastaDrive: p.pastaDrive || "", arquivosJson: JSON.stringify(p.arquivos || []),
      tipoDeProjeto: p.tipoDeProjeto || "INTERNO", status: p.statusApi || "PLANEJADO",
    };
  }
  async function sincronizarSprints(projetoId, sprints) {
    if (!Array.isArray(sprints)) return;
    const existentes = await requisitar(`/sprint/projeto/${encodeURIComponent(projetoId)}`);
    for (const s of sprints) {
      const atual = existentes.find(x => Number(x.numero) === Number(s.numero));
      const payload = {
        sprintName: `Sprint ${s.numero}`, projetoId, numero: Number(s.numero),
        statusSprint: atual?.statusSprint || s.statusSprint || "NAO_INICIADA",
        dataInicio: s.inicio ? `${s.inicio}T00:00:00` : null,
        dataFim: s.fim ? `${s.fim}T23:59:00` : null,
      };
      if (atual) await requisitar(`/sprint/${atual.id}`, { method: "PUT", body: JSON.stringify(payload) });
      else await requisitar("/sprint", { method: "POST", body: JSON.stringify(payload) });
    }
  }

  async function salvar(colecao, dados, id) {
    await iniciar();
    if (AUX_COLECOES.includes(colecao)) return salvarAux(colecao, dados, id);
    if (colecao === "usuarios") return salvarUsuario(dados, id);
    if (colecao === "setores") {
      const atual = id ? await obter("setores", id) : {};
      const completo = { ...(atual || {}), ...dados };
      const payload = { nome: completo.nome, sigla: completo.sigla || null, descricao: completo.descricao || null, ativo: completo.ativo ?? true };
      const r = id ? await requisitar(`/setores/${id}`, { method: "PUT", body: JSON.stringify(payload) }) : await requisitar("/setores", { method: "POST", body: JSON.stringify(payload) });
      return r.id;
    }
    if (colecao === "grupos") {
      const lista = await listar("grupos");
      const atual = id ? lista.find(g => g.id === id) : null;
      const completo = { ...(atual || {}), ...dados };
      const usuarios = await listar("usuarios");
      const membroIds = usuarios.filter(u => u.grupoId === id).map(u => u.id);
      const payload = { nome: completo.nome, liderId: completo.liderId || completo.lider || null, capacidade: completo.capacidade || 4, membroIds };
      const r = id ? await requisitar(`/grupos/${id}`, { method: "PUT", body: JSON.stringify(payload) }) : await requisitar("/grupos", { method: "POST", body: JSON.stringify(payload) });
      return r.id;
    }
    if (colecao === "projetos") {
      const lista = await listar("projetos");
      const atual = id ? lista.find(p => p.id === id) : null;
      const completo = { ...(atual || {}), ...dados };
      const payload = payloadProjeto(completo);
      const r = id ? await requisitar(`/projetos/${id}`, { method: "PUT", body: JSON.stringify(payload) }) : await requisitar("/projetos", { method: "POST", body: JSON.stringify(payload) });
      if (Array.isArray(completo.sprints)) await sincronizarSprints(r.id, completo.sprints);
      return r.id;
    }
    throw new Error(`A gravação de ${colecao} ainda não está disponível na API Java.`);
  }

  async function remover(colecao, id) {
    await iniciar();
    if (AUX_COLECOES.includes(colecao)) return removerAux(colecao, id);
    if (colecao === "usuarios") {
      const u = (await listar("usuarios")).find(x => x.id === id);
      if (!u) throw new Error("Usuário não encontrado.");
      return requisitar(`/usuarios/${encodeURIComponent(u.ra)}`, { method: "DELETE" });
    }
    const rotas = { grupos: "grupos", projetos: "projetos", setores: "setores" };
    if (!rotas[colecao]) throw new Error(`A exclusão de ${colecao} ainda não está disponível na API Java.`);
    return requisitar(`/${rotas[colecao]}/${id}`, { method: "DELETE" });
  }

  async function proximoCodigo() {
    const projetos = await listar("projetos");
    return Math.max(1800, ...projetos.map(p => Number(p.codigo) || 0)) + 1;
  }
  async function iniciar() {
    if (iniciado) return iniciado;
    iniciado = (async () => { await requisitar("/setores"); })();
    return iniciado;
  }
  async function entrar(usuario, senha) {
    const usuarios = await listar("usuarios");
    const u = usuarios.find(x => x.ra === usuario.trim() || x.email.toLowerCase() === usuario.trim().toLowerCase());
    if (!u) throw new Error("Usuário não encontrado no backend.");
    if (u.status !== "ativo") throw new Error("Seu cadastro ainda não está aprovado.");
    if (!CFG.autenticacaoDesativada) throw new Error("Configure a autenticação antes de habilitar o login.");
    localStorage.setItem(SESSAO, u.id); perfilCache = u;
    console.warn("PlatPlus: autenticação desativada temporariamente. A senha não foi validada.");
    return u;
  }
  async function sair() { localStorage.removeItem(SESSAO); perfilCache = null; }
  async function usuarioAtual() {
    const id = localStorage.getItem(SESSAO);
    if (!id) return null;
    if (perfilCache?.id === id) return perfilCache;
    const usuarios = await listar("usuarios");
    perfilCache = usuarios.find(u => u.id === id) || null;
    return perfilCache;
  }
  async function cadastrarConta(dados) {
    const payload = {
      nome: dados.nome, ra: dados.ra, email: dados.email.toLowerCase(), papel: dados.cargo || dados.papel,
      area: dados.area || "", titulo: dados.titulo || "", turnoInicio: dados.turnoInicio || "", turnoFim: dados.turnoFim || "", status: "pendente"
    };
    const existentes = await listar("usuarios");
    if ((payload.papel === "coordenador" || payload.papel === "gestor_geral") && !existentes.some(u => ["coordenador", "gestor_geral"].includes(u.papel) && u.status === "ativo")) payload.status = "ativo";
    const id = await salvar("usuarios", payload);
    return { id, ...payload };
  }
  async function cadastrarPessoa(dados) {
    const payload = { ...dados, status: "ativo" };
    return salvar("usuarios", payload);
  }
  async function recuperarSenha() { throw new Error("A recuperação de senha ficará disponível quando a autenticação for integrada."); }
  async function alterarSenha() { throw new Error("A alteração de senha ficará disponível quando a autenticação for integrada."); }
  async function registrar(acao, quem) {
    try { const p = quem || await usuarioAtual(); salvarAux("auditoria", { usuario: p?.nome || "Sistema", data: new Date().toISOString(), acao }); } catch { /* não bloqueia a tela */ }
  }
  async function notificar(tipo, mensagem, link, projetoId) {
    try { const p = await usuarioAtual(); salvarAux("notificacoes", { tipo, mensagem, link: link || "", projetoId: projetoId || "", autor: p?.nome || "Sistema", data: new Date().toISOString(), lida: false }); } catch { /* não bloqueia a tela */ }
  }
  async function carregarExemplos() { throw new Error("Os dados de demonstração não são enviados para o banco Java. Cadastre os registros pela plataforma."); }

  return {
    modo, COLECOES: ["usuarios", "projetos", "grupos", "tarefas", "notificacoes", "auditoria", "setores"], iniciar,
    get recuperando() { return false; }, listar, obter, salvar, remover, proximoCodigo,
    entrar, sair, usuarioAtual, cadastrarConta, cadastrarPessoa, recuperarSenha, alterarSenha,
    registrar, notificar, carregarExemplos,
  };
})();
