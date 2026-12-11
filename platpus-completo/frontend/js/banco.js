/* ==========================================================================
   PlatPlus + · banco.js — CONEXÃO COM O BANCO DE DADOS

   As telas (script.js) NUNCA falam direto com o banco: elas chamam as
   funções deste arquivo (Banco.listar, Banco.salvar, Banco.entrar...).
   Assim existem dois "motores" com as mesmas funções:

     • SUPABASE        → quando o config.js tem as chaves preenchidas.
                         Usa Supabase Auth (login) e as tabelas PostgreSQL
                         criadas pelos arquivos da pasta supabase/.
     • DEMONSTRAÇÃO    → quando as chaves ainda são "COLE_AQUI".
                         Usa o localStorage do navegador.

   Tabelas (no Supabase os nomes de coluna usam_sublinhado; aqui no
   JavaScript usamos camelCase. A tradução é automática, veja paraBanco):
     usuarios      { nome, ra, email, papel, area, titulo, turnoInicio, turnoFim,
                     grupoId, projetoIds,
                     status, trocarSenha }
     projetos      { codigo, nome, setor, inicio, prazo, gestorId, responsavel,
                     grupoId, descricao, pastaDrive, sprints[],
                     arquivos[] (links do Drive: { nome, url, sprint, por, data }), criadoPor }
     grupos        { nome, projetoId, liderId, capacidade, criadoPor }
     tarefas       { projetoId, titulo, responsavel, prazo, prioridade, etapa, sprint }
     notificacoes  { tipo, mensagem, link, projetoId, autor, data, lida }
     auditoria     { usuario, data, acao }
     setores       { nome }            ← projetos.setor guarda o id do setor

   Todas as funções são "async": quem chama usa await, porque ir ao
   banco de dados pela internet leva um tempinho.
   ========================================================================== */

const Banco = (() => {
  const CFG = PLASTPLUS_CONFIG;
  const COLECOES = ["usuarios", "projetos", "grupos", "tarefas", "notificacoes", "auditoria", "setores"];

  // Está configurado? (nenhum campo ainda com "COLE_AQUI")
  const configurado = !CFG.forcarDemonstracao &&
    Object.values(CFG.supabase).every(v => v && !String(v).includes("COLE_AQUI"));

  const modo = configurado ? "supabase" : "demonstracao";

  let sb = null;      // cliente do Supabase (depois de carregado)
  // Chegou pelo link de "Esqueci minha senha"? (o Supabase põe type=recovery no endereço)
  let recuperando = /type=recovery/.test(location.hash);
  let perfilCache = null;

  /* ------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------ */
  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function carregarScript(src) {
    return new Promise((ok, erro) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = ok;
      s.onerror = () => erro(new Error("Não foi possível carregar " + src + ". Verifique a internet."));
      document.head.appendChild(s);
    });
  }

  // Mensagens de erro do Supabase traduzidas para português
  function traduzirErro(e) {
    const msg = (e && (e.message || e.error_description)) || "";
    const regras = [
      [/invalid login credentials/i, "Usuário ou senha incorretos."],
      [/user already registered|already been registered/i, "Este e-mail já tem cadastro."],
      [/duplicate key.*ra|usuarios_ra_key/i, "Já existe um cadastro com este RA."],
      [/duplicate key.*email|usuarios_email_key/i, "Já existe um cadastro com este e-mail."],
      [/database error saving new user/i, "Não foi possível criar o cadastro (RA ou e-mail já usados?)."],
      [/password should be at least|weak password/i, "A senha precisa de pelo menos 8 caracteres."],
      [/email not confirmed/i, "Confirme seu e-mail (ou peça para desligarem \"Confirm email\" no Supabase)."],
      [/rate limit|too many/i, "Muitas tentativas. Aguarde alguns minutos."],
      [/row-level security|permission denied|violates row-level/i, "Você não tem permissão para esta ação."],
      [/projetos_setor_fkey|foreign key.*setor/i, "Este setor está em uso por projetos. Troque o setor deles antes de excluir."],
      [/setores_nome_key/i, "Já existe um setor com este nome."],
      [/failed to fetch|network/i, "Sem conexão com a internet."],
    ];
    const achou = regras.find(([re]) => re.test(msg));
    return new Error(achou ? achou[1] : (msg || "Erro inesperado."));
  }

  // ---------- Tradução JavaScript (camelCase) ↔ banco (snake_case) ----------
  const paraSnake = k => k.replace(/[A-Z]/g, l => "_" + l.toLowerCase());
  const paraCamel = k => k.replace(/_([a-z])/g, (_, l) => l.toUpperCase());

  // Antes de gravar: nomes de coluna em snake_case e "" vira null
  // (o banco não aceita texto vazio em colunas de id, data ou número)
  function paraBanco(obj) {
    const saida = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === "senhaDemo" || k === "semLogin" || k === "id") continue;
      saida[paraSnake(k)] = v === "" ? null : v;
    }
    return saida;
  }
  // Depois de ler: nomes em camelCase e null vira "" (as telas esperam texto)
  function doBanco(linha) {
    const saida = {};
    for (const [k, v] of Object.entries(linha)) {
      saida[paraCamel(k)] = v === null ? (k.endsWith("_ids") ? [] : "") : v;
    }
    return saida;
  }
  // Supabase devolve { data, error }: transforma o error em exceção traduzida
  function conferir({ data, error }) {
    if (error) throw traduzirErro(error);
    return data;
  }

  /* ------------------------------------------------------------------
     MOTOR DEMONSTRAÇÃO (localStorage)
     ------------------------------------------------------------------ */
  const CHAVE_DB = "plastplus-db";
  const VERSAO_DADOS = 6;
  const CHAVE_SESSAO = "plastplus-sessao";

  function lerLocal() {
    let dados = null;
    try { dados = JSON.parse(localStorage.getItem(CHAVE_DB)); } catch (e) { dados = null; }
    // Versão 3 = setores cadastráveis. Quem tinha a versão 2 só ganha a
    // lista de setores (os ids "estagio", "pmo"... são os mesmos de antes).
    if (dados && dados.versao === 2) {
      dados.setores = DadosExemplo.gerar().setores;
      dados.versao = 3;
      salvarLocal(dados);
    }
    // Versão 4 = papel "Gestor" (gestor_geral): acrescenta a Helena de exemplo.
    if (dados && dados.versao === 3) {
      const helena = DadosExemplo.gerar().usuarios.find(u => u.id === "u14");
      if (helena && !dados.usuarios.some(u => u.id === "u14" || u.ra === helena.ra)) dados.usuarios.push(helena);
      dados.versao = 4;
      salvarLocal(dados);
    }
    // Versão 5 = Kanban com aprovação: Backlog vira "A fazer" e
    // Em andamento vira "Iniciado" (as tarefas continuam as mesmas).
    if (dados && dados.versao === 4) {
      const troca = { "backlog": "a-fazer", "em-andamento": "iniciado" };
      dados.tarefas.forEach(t => { t.etapa = troca[t.etapa] || t.etapa; });
      dados.versao = 5;
      salvarLocal(dados);
    }
    // Versão 6 = 4 cargos (Estagiário, Gestor PMO, Líder de PMO, Mentor), projeto
    // com Líder de PMO e Mentor, e turno de cada pessoa. Acrescenta as pessoas novas
    // de exemplo e completa os campos novos nos projetos e grupos de exemplo.
    if (dados && dados.versao === 5) {
      const ex = DadosExemplo.gerar();
      ex.usuarios.forEach(u => {
        if (!dados.usuarios.some(x => x.id === u.id || x.ra === u.ra)) dados.usuarios.push(u);
      });
      dados.projetos.forEach(p => {
        const modelo = ex.projetos.find(x => x.id === p.id);
        if (modelo && !p.liderPmoId) p.liderPmoId = modelo.liderPmoId;
        if (modelo && !p.mentorId) p.mentorId = modelo.mentorId;
      });
      dados.usuarios.forEach(u => {
        const modelo = ex.usuarios.find(x => x.id === u.id);
        if (modelo && !u.turnoInicio && modelo.turnoInicio) { u.turnoInicio = modelo.turnoInicio; u.turnoFim = modelo.turnoFim; }
      });
      dados.versao = 6;
      salvarLocal(dados);
    }
    // Dados de uma versão mais antiga são trocados pelos novos exemplos.
    if (!dados || dados.versao !== VERSAO_DADOS) {
      dados = { ...DadosExemplo.gerar(), versao: VERSAO_DADOS };
      salvarLocal(dados);
    }
    return dados;
  }
  function salvarLocal(dados) {
    localStorage.setItem(CHAVE_DB, JSON.stringify(dados));
  }

  /* ------------------------------------------------------------------
     INICIAR: carrega a biblioteca do Supabase (se configurado)
     ------------------------------------------------------------------ */
  let iniciado = null;
  function iniciar() {
    if (iniciado) return iniciado;
    iniciado = (async () => {
      if (modo !== "supabase") { lerLocal(); return; }
      await carregarScript(`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${CFG.versaoSupabase}`);
      sb = window.supabase.createClient(CFG.supabase.url, CFG.supabase.chaveAnonima);
      await sb.auth.getSession();   // recupera quem já estava logado neste navegador
    })();
    return iniciado;
  }

  /* ------------------------------------------------------------------
     CRUD genérico: listar, obter, salvar (criar/atualizar), remover
     No Supabase, as regras RLS já devolvem SÓ as linhas que a pessoa
     pode ver. O script.js filtra de novo (filtrarPorAcesso) e assim
     o modo demonstração se comporta igual.
     ------------------------------------------------------------------ */
  async function listar(colecao) {
    await iniciar();
    if (modo === "supabase") {
      return conferir(await sb.from(colecao).select("*")).map(doBanco);
    }
    return (lerLocal()[colecao] || []).map(x => ({ ...x }));
  }

  async function obter(colecao, id) {
    await iniciar();
    if (!id) return null;
    if (modo === "supabase") {
      const linha = conferir(await sb.from(colecao).select("*").eq("id", id).maybeSingle());
      return linha ? doBanco(linha) : null;
    }
    const item = lerLocal()[colecao].find(x => x.id === id);
    return item ? { ...item } : null;
  }

  // Sem id = cria; com id = atualiza só os campos enviados. Devolve o id.
  async function salvar(colecao, dados, id) {
    await iniciar();
    const limpo = { ...dados };
    delete limpo.id;
    if (modo === "supabase") {
      if (id) {
        // count: quantas linhas mudaram. 0 = a regra (RLS) não deixou
        const r = await sb.from(colecao).update(paraBanco(limpo), { count: "exact" }).eq("id", id);
        conferir(r);
        if (r.count === 0) throw new Error("Você não tem permissão para esta ação.");
        if (colecao === "usuarios") perfilCache = null;
        return id;
      }
      // O id é criado aqui mesmo (uuid), assim não precisamos ler a linha de volta
      const novo = crypto.randomUUID();
      conferir(await sb.from(colecao).insert({ ...paraBanco(limpo), id: novo }));
      return novo;
    }
    const tudo = lerLocal();
    if (id) {
      const i = tudo[colecao].findIndex(x => x.id === id);
      if (i >= 0) tudo[colecao][i] = { ...tudo[colecao][i], ...limpo };
      else tudo[colecao].push({ id, ...limpo });
    } else {
      id = novoId();
      tudo[colecao].push({ id, ...limpo });
    }
    salvarLocal(tudo);
    perfilCache = null;
    return id;
  }

  async function remover(colecao, id) {
    await iniciar();
    if (modo === "supabase") {
      // Pessoa: a função excluir_usuario apaga também o LOGIN (auth.users)
      if (colecao === "usuarios") { conferir(await sb.rpc("excluir_usuario", { p_id: id })); return; }
      const r = await sb.from(colecao).delete({ count: "exact" }).eq("id", id);
      conferir(r);
      if (r.count === 0) throw new Error("Você não tem permissão para esta ação.");
      return;
    }
    const tudo = lerLocal();
    tudo[colecao] = tudo[colecao].filter(x => x.id !== id);
    salvarLocal(tudo);
  }

  // Próximo número de projeto (#1811...). No Supabase quem calcula é o
  // banco, porque o Gestor não enxerga os projetos dos outros.
  async function proximoCodigo() {
    await iniciar();
    if (modo === "supabase") return conferir(await sb.rpc("proximo_codigo"));
    return Math.max(1800, ...lerLocal().projetos.map(p => p.codigo || 0)) + 1;
  }

  /* ------------------------------------------------------------------
     LOGIN, CADASTRO E SESSÃO
     ------------------------------------------------------------------ */
  // Aceita RA, matrícula ou e-mail
  async function entrar(usuario, senha) {
    await iniciar();
    usuario = usuario.trim();
    if (modo === "supabase") {
      let email = usuario;
      if (!usuario.includes("@")) {
        // Login por RA: a função email_do_ra (no banco) devolve o e-mail
        email = conferir(await sb.rpc("email_do_ra", { p_ra: usuario }));
        if (!email) throw new Error("Usuário ou senha incorretos.");
      }
      conferir(await sb.auth.signInWithPassword({ email, password: senha }));
      perfilCache = null;
      const p = await usuarioAtual();
      await barrarSeNaoAprovado(p);
      await registrar("Entrou na plataforma", p);
      return p;
    }
    const u = lerLocal().usuarios.find(x =>
      (x.email.toLowerCase() === usuario.toLowerCase() || x.ra === usuario) && x.senhaDemo === senha);
    if (!u) throw new Error("Usuário ou senha incorretos.");
    await barrarSeNaoAprovado(u);
    localStorage.setItem(CHAVE_SESSAO, u.id);
    perfilCache = null;
    await registrar("Entrou na plataforma", u);
    return u;
  }

  // Só entra quem foi APROVADO pelo Gestor PMO ou pelo Mentor
  async function barrarSeNaoAprovado(p) {
    if (p && p.status === "ativo") return;           // aprovado: pode entrar
    if (modo === "supabase") {
      perfilCache = null;
      await sb.auth.signOut();                       // desfaz o login
    }
    if (p && p.status === "recusado") {
      throw new Error("Seu cadastro foi recusado. Procure o Mentor do PMO.");
    }
    throw new Error("Seu cadastro ainda aguarda aprovação do Gestor PMO ou do Mentor.");
  }

  async function sair() {
    await iniciar();
    perfilCache = null;
    if (modo === "supabase") { await sb.auth.signOut(); return; }
    localStorage.removeItem(CHAVE_SESSAO);
  }

  // Perfil de quem está logado (ou null)
  async function usuarioAtual() {
    await iniciar();
    if (perfilCache) return perfilCache;
    if (modo === "supabase") {
      const { data } = await sb.auth.getUser();
      if (!data || !data.user) return null;
      perfilCache = await obter("usuarios", data.user.id);
      return perfilCache;
    }
    const id = localStorage.getItem(CHAVE_SESSAO);
    perfilCache = id ? await obter("usuarios", id) : null;
    return perfilCache;
  }

  // AUTOCADASTRO (tela "Criar acesso"). TODO MUNDO nasce "pendente".
  // Estagiário e Gestor: aprovados por Gestor PMO ou Mentor.
  // Mentor: aprovado por outro Mentor.
  // Exceção: o PRIMEIRO Mentor do sistema entra direto.
  async function cadastrarConta(dados) {
    await iniciar();
    const perfil = {
      nome: dados.nome,
      ra: dados.ra,
      email: dados.email.toLowerCase(),
      papel: dados.papel || dados.cargo || "colaborador",
      area: dados.area || "",
      titulo: dados.titulo || "",
      turnoInicio: dados.turnoInicio || "",
      turnoFim: dados.turnoFim || "",
      grupoId: "",
      projetoIds: [],
      status: "pendente",
      trocarSenha: false,
    };
    const NOMES = { coordenador: "Mentor de Projetos", gestor_geral: "Líder de PMO", gestor: "Gestor PMO", colaborador: "Estagiário" };
    const aviso = `${perfil.nome} pediu acesso como ${NOMES[perfil.papel] || perfil.papel}`;

    if (modo === "supabase") {
      // O login é criado no Supabase Auth. A linha em "usuarios" é criada
      // SOZINHA pelo gatilho novo_usuario (02_seguranca.sql), que também
      // decide o status, registra a auditoria e avisa quem aprova.
      const r = conferir(await sb.auth.signUp({
        email: perfil.email, password: dados.senha,
        options: { data: { nome: perfil.nome, ra: perfil.ra, papel: perfil.papel,
                           turno_inicio: perfil.turnoInicio, turno_fim: perfil.turnoFim } },
      }));
      perfilCache = null;
      const meu = r.user ? await obter("usuarios", r.user.id).catch(() => null) : null;
      if (meu && meu.status === "ativo") return meu;   // 1º Mentor: já entra
      await sb.auth.signOut();                          // pendente não fica logado
      return { id: r.user?.id, ...perfil };
    }

    // Modo demonstração
    const usuarios = await listar("usuarios");
    if (usuarios.some(u => u.email === perfil.email || u.ra === perfil.ra)) {
      throw new Error("Já existe um cadastro com este e-mail ou RA.");
    }
    // Primeiro Mentor (ou Gestor) do sistema entra direto
    const TOTAIS = ["coordenador", "gestor_geral"];
    const temTopo = usuarios.some(u => TOTAIS.includes(u.papel) && u.status === "ativo");
    if (TOTAIS.includes(perfil.papel) && !temTopo) perfil.status = "ativo";
    const id = await salvar("usuarios", { ...perfil, senhaDemo: dados.senha });
    await registrar("Pediu acesso como " + (NOMES[perfil.papel] || perfil.papel), { nome: perfil.nome });
    if (perfil.status !== "ativo") await notificar("alocacao", aviso, "pessoas.html");
    return { id, ...perfil };
  }

  // CADASTRO FEITO POR GESTOR OU SUPERVISOR (tela Pessoas → Cadastrar).
  // A pessoa já nasce APROVADA e com login: entra com o RA e a senha
  // (a digitada ou a senha padrão do config.js) e troca no 1º acesso.
  async function cadastrarPessoa(dados, senha) {
    await iniciar();
    senha = senha || CFG.senhaPadrao;
    const perfil = { area: "", titulo: "", grupoId: "", projetoIds: [], ...dados,
      email: dados.email.toLowerCase(), status: "ativo", trocarSenha: true };

    if (modo === "supabase") {
      // Um SEGUNDO cliente, que não guarda sessão: criar o login da outra
      // pessoa sem desconectar quem está cadastrando.
      const temporario = window.supabase.createClient(CFG.supabase.url, CFG.supabase.chaveAnonima,
        { auth: { persistSession: false, autoRefreshToken: false, storageKey: "plastplus-cadastro" } });
      const r = conferir(await temporario.auth.signUp({
        email: perfil.email, password: senha,
        options: { data: { nome: perfil.nome, ra: perfil.ra, papel: perfil.papel, cadastro_interno: true } },
      }));
      if (!r.user) throw new Error("O Supabase não criou o login. Confira se \"Confirm email\" está desligado.");
      // O gatilho criou a linha como "pendente"; quem cadastrou aprova e completa
      await salvar("usuarios", { status: "ativo", trocarSenha: true, projetoIds: perfil.projetoIds,
        grupoId: perfil.grupoId, area: perfil.area, titulo: perfil.titulo,
        turnoInicio: perfil.turnoInicio || "", turnoFim: perfil.turnoFim || "" }, r.user.id);
      return r.user.id;
    }
    const usuarios = await listar("usuarios");
    if (usuarios.some(u => u.email === perfil.email || u.ra === perfil.ra)) {
      throw new Error("Já existe alguém com este RA ou e-mail.");
    }
    return await salvar("usuarios", { ...perfil, senhaDemo: senha });
  }

  async function recuperarSenha(email) {
    await iniciar();
    if (modo === "supabase") {
      // O link do e-mail abre a página de Configurações já logado, para trocar a senha
      const destino = location.href.replace(/[^/]*$/, "configuracoes.html?primeiro=1");
      conferir(await sb.auth.resetPasswordForEmail(email, { redirectTo: destino }));
      return;
    }
    // Demonstração: não envia e-mail de verdade, só confere se existe
    const existe = lerLocal().usuarios.some(u => u.email === email.toLowerCase());
    if (!existe) throw new Error("Não encontramos este e-mail. Confira se digitou certo.");
  }

  // Troca a senha de quem está logado e tira a marca de "trocar no 1º acesso"
  async function alterarSenha(atual, nova) {
    await iniciar();
    const p = await usuarioAtual();
    if (modo === "supabase") {
      // Confere a senha atual entrando de novo com ela (menos no link de recuperação)
      if (!recuperando) {
        const ok = await sb.auth.signInWithPassword({ email: p.email, password: atual });
        if (ok.error) throw new Error("A senha atual está incorreta.");
      }
      conferir(await sb.auth.updateUser({ password: nova }));
      recuperando = false;
    } else {
      const tudo = lerLocal();
      const u = tudo.usuarios.find(x => x.id === p.id);
      if (!u || u.senhaDemo !== atual) throw new Error("A senha atual está incorreta.");
      u.senhaDemo = nova;
      salvarLocal(tudo);
    }
    if (p.trocarSenha) await salvar("usuarios", { trocarSenha: false }, p.id);
    perfilCache = null;
  }

  /* Arquivos: a plataforma não envia mais arquivos. Eles ficam no Google
     Drive e o projeto guarda só os links (projetos.arquivos), por sprint. */

  /* ------------------------------------------------------------------
     AUDITORIA E NOTIFICAÇÕES
     ------------------------------------------------------------------ */
  async function registrar(acao, quem) {
    try {
      const p = quem || await usuarioAtual();
      await salvar("auditoria", { usuario: p ? p.nome : "Sistema", data: new Date().toISOString(), acao });
    } catch (e) { /* auditoria nunca deve travar a tela */ }
  }

  // projetoId: de qual projeto é o aviso. Se não vier, sai do link
  // (projeto-detalhe.html?id=...). É ele que decide quem vê o aviso.
  async function notificar(tipo, mensagem, link, projetoId) {
    try {
      const eu = await usuarioAtual().catch(() => null);
      const doLink = (link || "").match(/projeto-detalhe\.html\?id=([^&#]+)/);
      await salvar("notificacoes", {
        tipo, mensagem, link: link || "",
        projetoId: projetoId || (doLink ? doLink[1] : ""),
        autor: eu ? eu.nome : "Sistema",
        data: new Date().toISOString(), lida: false,
      });
    } catch (e) { /* idem */ }
  }

  /* ------------------------------------------------------------------
     Recarregar os dados de exemplo (botão do Mentor)
     ------------------------------------------------------------------ */
  async function carregarExemplos() {
    await iniciar();
    if (modo === "supabase") {
      // No Supabase cada pessoa precisa de um login de verdade, então os
      // exemplos não são carregados: cadastre as pessoas pela tela Pessoas.
      throw new Error("No Supabase os dados de exemplo não são carregados. Cadastre as pessoas e projetos pelas telas.");
    }
    const ex = DadosExemplo.gerar();
    const sessao = localStorage.getItem(CHAVE_SESSAO);
    salvarLocal({ ...ex, versao: VERSAO_DADOS });
    if (!ex.usuarios.some(u => u.id === sessao)) localStorage.removeItem(CHAVE_SESSAO);
    perfilCache = null;
  }

  return {
    modo, COLECOES, iniciar,
    get recuperando() { return recuperando; },
    listar, obter, salvar, remover, proximoCodigo,
    entrar, sair, usuarioAtual, cadastrarConta, cadastrarPessoa, recuperarSenha, alterarSenha,
    registrar, notificar, carregarExemplos,
  };
})();
