/* ==========================================================================
   PlatPlus + · script.js — COMPORTAMENTO DAS TELAS

   Organização:
     1. Atalhos e utilidades (buscar elementos, criar elementos, datas)
     2. Regras do negócio (progresso, status do projeto e do grupo)
     3. Tema, menu, permissões e moldura comum
     4. Componentes reaproveitados (abas, filtros, arrastar e soltar, exportar)
     5. Uma função por página (paginas.dashboard, paginas.projetos, ...)
     6. Início: descobre a página atual e chama a função certa

   Cada <body> tem data-pagina="nome-da-pagina": é assim que este arquivo
   sabe qual tela está aberta.
   ========================================================================== */

/* ---------- 1. ATALHOS E UTILIDADES ---------- */
const $ = (seletor, base = document) => base.querySelector(seletor);
const $$ = (seletor, base = document) => [...base.querySelectorAll(seletor)];

// Cria um elemento com atributos e filhos. Usa textContent (nunca innerHTML)
// para que um texto digitado por alguém não vire código na página.
function h(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === false || valor === null || valor === undefined) continue;
    if (nome === "texto") el.textContent = valor;
    else if (nome.startsWith("on")) el.addEventListener(nome.slice(2), valor);
    else el.setAttribute(nome, valor === true ? "" : valor);
  }
  for (const f of filhos.flat()) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

function definirTexto(seletor, texto) {
  const el = typeof seletor === "string" ? $(seletor) : seletor;
  if (el) el.textContent = texto;
}

const parametro = (nome) => new URLSearchParams(location.search).get(nome);

const hoje = () => new Date().toISOString().slice(0, 10);
function diasAte(dataISO) {
  if (!dataISO) return Infinity;
  return Math.round((new Date(dataISO + "T00:00:00") - new Date(hoje() + "T00:00:00")) / 86400000);
}
function dataBR(dataISO) {
  if (!dataISO) return "—";
  const [a, m, d] = dataISO.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
function tempoRelativo(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const horas = Math.round(min / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? "ontem" : `há ${dias} dias`;
}
const iniciais = (nome = "") => nome.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase() || "--";

// Aviso flutuante que some sozinho
function aviso(mensagem) {
  const el = h("div", { class: "aviso-flutuante", role: "status", texto: mensagem });
  document.body.append(el);
  setTimeout(() => el.remove(), 3500);
}

function mostrarMensagem(seletor, texto) {
  const el = $(seletor);
  if (!el) return;
  el.textContent = texto;
  el.hidden = !texto;
}

// Liga/desliga um botão enquanto o banco responde
async function comBotaoOcupado(botao, tarefa) {
  const textoOriginal = botao ? botao.textContent : "";
  if (botao) { botao.disabled = true; botao.textContent = "Aguarde…"; }
  try { return await tarefa(); }
  finally { if (botao) { botao.disabled = false; botao.textContent = textoOriginal; } }
}

/* ---------- 2. REGRAS DO NEGÓCIO ---------- */
const NOMES_STATUS = {
  "em-dia": "Em dia", "atencao": "Atenção", "critico": "Crítico",
  "nao-iniciado": "Não iniciado", "concluido": "Concluído",
};
// OS 4 CARGOS. A CHAVE fica guardada no banco; o NOME aparece na tela.
// As chaves são as antigas (para não precisar mudar os dados):
//   coordenador  = Mentor de Projetos · nível 4 · vê e faz tudo
//   gestor_geral = Líder de PMO       · nível 3 · vê tudo; não mexe em Líderes e Mentores
//   gestor       = Gestor PMO         · nível 2 · só os projetos em que é responsável
//   colaborador  = Estagiário         · nível 1 · só o próprio projeto
const NOMES_PAPEL = { coordenador: "Mentor de Projetos", gestor_geral: "Líder de PMO", gestor: "Gestor PMO", colaborador: "Estagiário" };
const NIVEL_PAPEL = { colaborador: 1, gestor: 2, gestor_geral: 3, coordenador: 4 };
// Líder de PMO e Mentor ENXERGAM tudo (todos os projetos e grupos)
const PAPEIS_TOTAIS = ["coordenador", "gestor_geral"];

// Quem aprova, cadastra, edita e exclui pessoas de um cargo:
// só quem está ACIMA dele. Exceção: Mentor aprova Mentor.
//   Estagiário   ← Gestor PMO, Líder de PMO, Mentor
//   Gestor PMO   ← Líder de PMO, Mentor
//   Líder de PMO ← Mentor
//   Mentor       ← Mentor
function possoGerirPapel(eu, papel) {
  if (!eu || eu.status !== "ativo") return false;
  const meu = NIVEL_PAPEL[eu.papel] || 0;
  const dele = NIVEL_PAPEL[papel] || 0;
  if (meu < 2) return false;                // Estagiário não gere ninguém
  return meu === 4 || meu > dele;
}
// Setores agora são CADASTRADOS (tabela setores). Esta função acha o nome pelo id.
function nomeDoSetor(setores, id) {
  return setores.find(s => s.id === id)?.nome || "—";
}
const NOMES_AREA = { "banco-de-dados": "Banco de Dados", backend: "Back-end", frontend: "Front-end", design: "Design" };
// As 4 colunas do Kanban. "Pendente de aprovação" é onde o Estagiário
// entrega; só o Gestor PMO (ou o nível acima) passa para Concluído.
const NOMES_ETAPA = {
  "a-fazer": "A fazer",
  "iniciado": "Iniciado",
  "pendente-aprovacao": "Pendente de aprovação",
  "concluido": "Concluído",
};
// Dados antigos (Backlog / Em andamento) viram as etapas novas
const ETAPAS_ANTIGAS = { "backlog": "a-fazer", "em-andamento": "iniciado" };
const etapaAtual = (etapa) => ETAPAS_ANTIGAS[etapa] || etapa || "a-fazer";
// Quem pode dar uma tarefa como CONCLUÍDA (aprovar)
const podeConcluir = (eu) => ["coordenador", "gestor"].includes(papelEfetivo(eu));
const NOMES_PRIORIDADE = { baixa: "Baixa", media: "Média", alta: "Alta" };
const NOMES_TIPO = { prazo: "Prazo", critico: "Crítico", alocacao: "Alocação", arquivo: "Arquivo", sprint: "Sprint", kanban: "Kanban" };

function selo(status) {
  return h("span", { class: `status status-${status}`, texto: NOMES_STATUS[status] || status });
}

const tarefasDo = (projeto, tarefas) => tarefas.filter(t => t.projetoId === projeto.id);
const atrasada = (t) => t.etapa !== "concluido" && t.prazo && diasAte(t.prazo) < 0;

function progressoDo(projeto, tarefas) {
  const lista = tarefasDo(projeto, tarefas);
  if (!lista.length) return 0;
  return Math.round(100 * lista.filter(t => t.etapa === "concluido").length / lista.length);
}

// O status é CALCULADO (ninguém digita): assim ele nunca fica desatualizado.
function statusDo(projeto, tarefas) {
  const lista = tarefasDo(projeto, tarefas);
  const progresso = progressoDo(projeto, tarefas);
  if (lista.length && progresso === 100) return "concluido";
  if (!lista.length || diasAte(projeto.inicio) > 0) return "nao-iniciado";
  if (diasAte(projeto.prazo) < 0) return "critico";
  if ((diasAte(projeto.prazo) <= 7 && progresso < 80) || lista.some(atrasada)) return "atencao";
  return "em-dia";
}

function statusDoGrupo(grupo, projetos, tarefas) {
  const p = projetos.find(x => x.id === grupo.projetoId);
  return p ? statusDo(p, tarefas) : "nao-iniciado";
}

// Só aceitamos links https:// (evita links perigosos, como "javascript:")
function linkSeguro(texto) {
  try {
    const u = new URL((texto || "").trim());
    return u.protocol === "https:" ? u.href : "";
  } catch (e) { return ""; }
}

// Confere o turno digitado num formulário. Devolve a mensagem de erro (ou "").
function erroDoTurno(papel, inicio, fim) {
  if (["colaborador", "coordenador"].includes(papel) && (!inicio || !fim)) return "Informe a entrada e a saída do turno.";
  if (Boolean(inicio) !== Boolean(fim)) return "Preencha a entrada e a saída do turno (ou deixe as duas em branco).";
  if (inicio && fim <= inicio) return "A saída precisa ser depois da entrada.";
  return "";
}

// TURNO. Cada pessoa tem o seu (turnoInicio / turnoFim, no cadastro dela).
// O turno do GRUPO não é digitado: vai da entrada MAIS CEDO à saída MAIS
// TARDE entre os integrantes (o primeiro que entra e o último que sai).
function turnoDoGrupo(grupo, pessoas) {
  const comTurno = pessoas.filter(u => u.grupoId === grupo?.id && u.turnoInicio && u.turnoFim);
  if (!comTurno.length) return null;
  return {
    turnoInicio: comTurno.map(u => u.turnoInicio).sort()[0],
    turnoFim: comTurno.map(u => u.turnoFim).sort().at(-1),
  };
}

// Turno em texto: "08:00 às 14:00 · Manhã".
// O período sai da hora de ENTRADA; mais de 8 horas seguidas = Integral.
function turnoTexto(turno) {
  if (!turno?.turnoInicio || !turno?.turnoFim) return "Não definido";
  const minutos = (hora) => { const [h, m] = hora.split(":").map(Number); return h * 60 + m; };
  const ini = minutos(turno.turnoInicio);
  const duracao = minutos(turno.turnoFim) - ini;
  let periodo = ini < 12 * 60 ? "Manhã" : ini < 18 * 60 ? "Tarde" : "Noite";
  if (duracao > 8 * 60) periodo = "Integral";
  return `${turno.turnoInicio} às ${turno.turnoFim} · ${periodo}`;
}

function sprintAtual(projeto) {
  const s = projeto.sprints || [];
  const agora = hoje();
  return s.find(x => x.inicio <= agora && agora <= x.fim) || (s.length ? (agora < s[0].inicio ? s[0] : s[s.length - 1]) : null);
}

/* ---------- SPRINTS E EQUIPE ---------- */

// Soma dias a uma data "AAAA-MM-DD". Meio-dia UTC evita erro de fuso horário.
function somarDias(iso, dias) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Sprints de 2 semanas, do início até o prazo do projeto (no mínimo 1)
function gerarSprints(inicio, prazo) {
  const sprints = [];
  let ini = inicio;
  while (sprints.length < 26 && (sprints.length === 0 || ini <= prazo)) {
    let fim = somarDias(ini, 13);
    if (prazo && fim > prazo && prazo >= ini) fim = prazo;   // a última termina no prazo
    sprints.push({ numero: sprints.length + 1, inicio: ini, fim });
    ini = somarDias(fim, 1);
  }
  return sprints;
}

// Equipe do projeto: estagiários aprovados que têm o projeto em
// projetoIds OU que estão no grupo do projeto
function equipeDo(projeto, usuarios) {
  return usuarios.filter(u =>
    u.status === "ativo" && u.papel === "colaborador" &&
    (idsDoUsuario(u).includes(projeto.id) ||
      (projeto.grupoId && u.grupoId === projeto.grupoId)));
}

/* Regra de ouro das equipes:
   • cada GRUPO está em no máximo 1 projeto (e cada projeto tem no máximo 1 grupo);
   • cada COLABORADOR está em no máximo 1 grupo e 1 projeto;
   • quem está num grupo está no projeto DESSE grupo.
   O Gestor PMO pode liderar vários projetos (e, por eles, vários grupos). */

// Quantas pessoas há no grupo, sem contar "u" (para saber se cabe mais um)
function ocupacaoDo(grupo, todos, u) {
  return todos.usuarios.filter(x => x.grupoId === grupo.id && x.id !== u?.id).length;
}

// O que muda no perfil de quem ENTRA no projeto: sai do projeto antigo e
// entra no grupo do projeto, se houver vaga.
function mudancasAoEntrar(u, projeto, todos) {
  const grupo = todos.grupos.find(g => g.id === projeto.grupoId);
  const cabe = grupo && ocupacaoDo(grupo, todos, u) < (grupo.capacidade || 4);
  return { projetoIds: [projeto.id], grupoId: cabe ? grupo.id : "" };
}

// O que muda no perfil de quem SAI do projeto: fica sem projeto e sem grupo
function mudancasAoSair(u, projeto) {
  return { projetoIds: idsDoUsuario(u).filter(id => id !== projeto.id), grupoId: "" };
}

// O que muda no perfil de quem ENTRA no grupo: vai junto para o projeto do grupo
function mudancasAoEntrarNoGrupo(u, grupo) {
  return { grupoId: grupo.id, projetoIds: grupo.projetoId ? [grupo.projetoId] : [] };
}

// Quem SAIU de um grupo que liderava deixa o grupo sem líder (escolha outro em Editar)
async function soltarLideranca(u, grupoAntigoId, todos) {
  if (!grupoAntigoId || u.grupoId === grupoAntigoId) return;
  const g = todos.grupos.find(x => x.id === grupoAntigoId);
  if (g && g.liderId === u.id) {
    const substituto = todos.usuarios.find(x => x.id !== u.id && x.grupoId === grupoAntigoId && x.status === "ativo" && x.papel === "colaborador");
    if (!substituto) {
      throw new Error(`O ${g.nome} precisa ter um líder. Cadastre ou aloque outro Estagiário antes de retirar o líder atual.`);
    }
    await Banco.salvar("grupos", { liderId: substituto.id }, g.id);
    g.liderId = substituto.id;
  }
}

// Liga (ou desliga) um grupo de um projeto e leva os integrantes junto.
// projetoNovo = "" desliga. Mantém os dois lados: grupo.projetoId e projeto.grupoId.
async function ligarGrupoAoProjeto(grupo, projetoNovo, todos) {
  const antigo = grupo.projetoId || "";
  if (antigo === projetoNovo) return;
  if (antigo && todos.projetos.some(p => p.id === antigo && p.grupoId === grupo.id)) {
    await Banco.salvar("projetos", { grupoId: "" }, antigo);
  }
  if (projetoNovo) await Banco.salvar("projetos", { grupoId: grupo.id }, projetoNovo);
  await Banco.salvar("grupos", { projetoId: projetoNovo }, grupo.id);
  grupo.projetoId = projetoNovo;
  for (const u of todos.usuarios.filter(x => x.grupoId === grupo.id)) {
    const mudou = { projetoIds: projetoNovo ? [projetoNovo] : [] };
    await Banco.salvar("usuarios", mudou, u.id);
    Object.assign(u, mudou);
  }
}

/* ---------- REGRAS DE ACESSO (quem vê o quê) ----------
   Mentor: vê TUDO (é o máximo do sistema).
   Gestor PMO: só os projetos que lidera (campo gestorId).
   Estagiário: só os seus projetos e as pessoas do seu grupo. */

// NÍVEL DE ACESSO de quem está logado. Só quem foi APROVADO (status "ativo")
// tem acesso. Pendente ou recusado = vazio = sem acesso.
// Mentor e Líder de PMO ENXERGAM o mesmo (tudo): os dois viram "coordenador"
// aqui, e os data-papel do HTML valem igual para eles. O que separa os dois
// (quem aprova quem) está em possoGerirPapel.
function papelEfetivo(usuario) {
  if (!usuario || usuario.status !== "ativo") return "";
  return PAPEIS_TOTAIS.includes(usuario.papel) ? "coordenador" : usuario.papel;
}

// Lista de projetos da pessoa (vazia se ela não tiver nenhum)
function idsDoUsuario(u) {
  return u?.projetoIds || [];
}

// Quem vê cada notificação:
//  • Mentor, Líder de PMO e Gestor PMO: TODAS.
//  • Estagiário: só as do(s) projeto(s) dele — sprints que os superiores
//    alteraram, Kanban, links de arquivos, entradas na equipe, status do projeto.
//    Avisos gerais e pedidos de acesso ele não vê.
function notificacaoVisivel(n, idsProj, idsGrp, papel) {
  if (papel === "coordenador" || papel === "gestor") return true;
  if (papel !== "colaborador") return false;
  const link = n.link || "";
  const proj = n.projetoId || (link.match(/projeto-detalhe\.html\?id=([^&#]+)/) || [])[1];
  if (proj) return idsProj.has(proj);
  const grp = (link.match(/grupo-detalhe\.html\?id=([^&#]+)/) || [])[1];
  return grp ? idsGrp.has(grp) : false;   // sem projeto = aviso geral: não vê
}

// Gestor PMO: projetos que lidera, os grupos deles e as pessoas ligadas
function visaoDoGestor(eu, d) {
  const projetos = d.projetos.filter(p => p.gestorId === eu.id);
  const idsP = new Set(projetos.map(p => p.id));
  const grupos = d.grupos.filter(g =>
    idsP.has(g.projetoId) ||
    projetos.some(p => p.grupoId === g.id) ||
    g.criadoPor === eu.id);
  const idsG = new Set(grupos.map(g => g.id));
  const usuarios = d.usuarios.filter(u =>
    u.id === eu.id ||
    idsG.has(u.grupoId) ||
    idsDoUsuario(u).some(id => idsP.has(id)) ||
    // cadastros de Estagiário ainda não aprovados: ele pode aprovar
    (u.papel === "colaborador" && u.status !== "ativo"));
  return { projetos, grupos, usuarios };
}

// Estagiário: os projetos em que está e as pessoas do seu grupo
function visaoDoColaborador(eu, d) {
  const projetos = d.projetos.filter(p =>
    idsDoUsuario(eu).includes(p.id) ||
    (eu.grupoId && p.grupoId === eu.grupoId));
  const grupos = d.grupos.filter(g => g.id === eu.grupoId);
  const usuarios = d.usuarios.filter(u =>
    u.id === eu.id ||
    (eu.grupoId && u.grupoId === eu.grupoId && u.status === "ativo"));
  return { projetos, grupos, usuarios };
}

// Recebe TUDO (d) e devolve só o que "eu" posso ver
function filtrarPorAcesso(eu, d) {
  const papel = papelEfetivo(eu);
  if (papel === "coordenador") return d;           // vê tudo
  let visao = { projetos: [], grupos: [], usuarios: [] };
  if (papel === "gestor") visao = visaoDoGestor(eu, d);
  if (papel === "colaborador") visao = visaoDoColaborador(eu, d);
  const idsProj = new Set(visao.projetos.map(p => p.id));
  const idsGrp = new Set(visao.grupos.map(g => g.id));
  return {
    ...visao,
    tarefas: d.tarefas.filter(t => idsProj.has(t.projetoId)),
    notificacoes: d.notificacoes.filter(n =>
      notificacaoVisivel(n, idsProj, idsGrp, papel)),
  };
}

// Lê as coleções e devolve SÓ o que quem está logado pode ver.
// "todos" guarda a lista completa, para contas que precisam dela.
async function dadosVisiveis() {
  const eu = await Banco.usuarioAtual();
  const nomes = ["projetos", "grupos", "usuarios", "tarefas", "notificacoes"];
  const listas = await Promise.all(
    nomes.map(c => Banco.listar(c).catch(() => [])));
  const todos = {};
  nomes.forEach((nome, i) => { todos[nome] = listas[i]; });
  todos.tarefas.forEach(t => { t.etapa = etapaAtual(t.etapa); });
  return { eu, ...filtrarPorAcesso(eu, todos), todos };
}

// Troca a página por um aviso de "Acesso restrito"
function semAcesso(seletor, texto = "Você não tem acesso a este item.") {
  definirTexto(seletor, texto);
  const main = $("main");
  if (!main) return;
  main.replaceChildren(
    h("section", { class: "cartao" },
      h("h1", {}, "Acesso restrito"),
      h("p", {}, texto + " Fale com o Gestor PMO ou com o Mentor."),
      h("a", { href: "dashboard.html", class: "btn btn-primario" },
        "Voltar ao painel")));
}

/* ---------- 3. TEMA, MENU, PERMISSÕES E MOLDURA ---------- */
const CHAVE_TEMA = "plastplus-tema";
const CHAVE_MENU = "plastplus-menu-recolhido";
const CHAVE_VISAO = "plastplus-visao";

function aplicarTema() {
  const escolha = localStorage.getItem(CHAVE_TEMA) || "claro";
  const escuro = escolha === "escuro" || (escolha === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.tema = escuro ? "escuro" : "claro";
}
aplicarTema(); // roda já, para a página não "piscar" branca no tema escuro

function aplicarPermissoes(usuario) {
  const papel = papelEfetivo(usuario);
  $$("[data-papel]").forEach(el => {
    el.hidden = !el.dataset.papel.split(" ").includes(papel);
  });
}

async function montarMoldura(usuario) {
  // Avatar com as iniciais
  const avatar = $("#avatar");
  if (avatar) { avatar.textContent = iniciais(usuario.nome); avatar.title = `${usuario.nome} · Meu perfil`; }

  // Sigla de cada item do menu (aparece quando o menu está recolhido)
  $$(".menu-lateral a").forEach(a => { a.dataset.sigla = a.textContent.trim().slice(0, 2); a.title = a.textContent.trim(); });

  // Recolher menu (lembra a escolha)
  const btnMenu = $("#btn-recolher-menu");
  const recolher = (sim) => {
    document.body.classList.toggle("menu-recolhido", sim);
    if (btnMenu) { btnMenu.setAttribute("aria-expanded", String(!sim)); btnMenu.textContent = sim ? "Expandir menu" : "Recolher menu"; }
  };
  recolher(localStorage.getItem(CHAVE_MENU) === "sim");
  btnMenu?.addEventListener("click", () => {
    const sim = !document.body.classList.contains("menu-recolhido");
    localStorage.setItem(CHAVE_MENU, sim ? "sim" : "nao");
    recolher(sim);
  });

  // Atalho de tema: alterna claro/escuro
  $("#btn-tema")?.addEventListener("click", () => {
    const atual = document.documentElement.dataset.tema;
    localStorage.setItem(CHAVE_TEMA, atual === "escuro" ? "claro" : "escuro");
    aplicarTema();
  });

  // Contador de alertas = notificações não lidas
  try {
    const { notificacoes } = await dadosVisiveis();   // só os meus avisos
    const naoLidas = notificacoes.filter(n => !n.lida).length;
    const c = $("#contador-alertas");
    if (c) { c.textContent = naoLidas; c.toggleAttribute("data-zero", naoLidas === 0); }
  } catch (e) { /* sem alertas */ }

  // A busca global repete o termo pesquisado
  const q = parametro("q");
  if (q && $("#busca-global")) $("#busca-global").value = q;
}

/* ---------- 4. COMPONENTES REAPROVEITADOS ---------- */
// Abas: mostra só a seção do link clicado (as seções têm class="aba-conteudo")
function ativarAbas() {
  const links = $$(".abas a[href^='#']");
  if (!links.length) return;
  const mostrar = (id) => {
    if (!id || !document.getElementById(id)) id = links[0].getAttribute("href").slice(1);
    links.forEach(a => a.setAttribute("aria-current", String(a.getAttribute("href") === "#" + id)));
    $$(".aba-conteudo").forEach(s => { s.hidden = s.id !== id; });
  };
  links.forEach(a => a.addEventListener("click", (ev) => {
    ev.preventDefault();
    const id = a.getAttribute("href").slice(1);
    history.replaceState(null, "", "#" + id);
    mostrar(id);
  }));
  mostrar(location.hash.slice(1));
}

// Botões com aria-pressed: só um ativo por vez. Chama aoMudar(valor).
// "Só os meus" (Líder de PMO e Mentor): eles enxergam TODOS os projetos e
// grupos, mas podem filtrar só aqueles em que são o Líder de PMO / o Mentor.
// A escolha fica lembrada no navegador.
const CHAVE_SO_MEUS = "plastplus-so-meus";
function souResponsavelDe(eu, projeto) {
  if (!projeto) return false;
  if (eu.papel === "gestor_geral") return projeto.liderPmoId === eu.id;
  if (eu.papel === "coordenador") return projeto.mentorId === eu.id;
  return true;                        // Gestor PMO e Estagiário já só veem os seus
}
function ativarSoMeus(eu, aoMudar) {
  const caixa = $("#visao-minha");
  if (!caixa || !PAPEIS_TOTAIS.includes(eu.papel)) return () => false;
  const botaoMeus = $("button[data-filtro=meus]", caixa);
  botaoMeus.textContent = eu.papel === "gestor_geral" ? "Só os que sou Líder de PMO" : "Só os que sou Mentor";
  let soMeus = localStorage.getItem(CHAVE_SO_MEUS) === "sim";
  ativarBotoesFiltro(caixa, (f) => {
    soMeus = f === "meus";
    localStorage.setItem(CHAVE_SO_MEUS, soMeus ? "sim" : "nao");
    aoMudar();
  });
  // Marca o botão lembrado (sem redesenhar: a página desenha logo depois)
  $$("button[data-filtro]", caixa).forEach(b => b.setAttribute("aria-pressed", String((b.dataset.filtro === "meus") === soMeus)));
  return () => soMeus;
}

function ativarBotoesFiltro(grupo, aoMudar) {
  const botoes = $$("button[data-filtro]", grupo);
  botoes.forEach(b => b.addEventListener("click", () => {
    botoes.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    aoMudar(b.dataset.filtro);
  }));
  return (valor) => {
    const alvo = botoes.find(b => b.dataset.filtro === valor);
    if (alvo) alvo.click();
  };
}

// Arrastar e soltar: itens com draggable="true" e áreas com class="zona-soltar".
// aoSoltar(idDoItem, zonaDeDestino) é chamado quando o item cai numa zona.
function ativarArrastar(raiz, aoSoltar) {
  let arrastado = null;
  raiz.addEventListener("dragstart", (ev) => {
    const item = ev.target.closest("[draggable='true']");
    if (!item) return;
    arrastado = item;
    item.classList.add("arrastando");
    ev.dataTransfer.effectAllowed = "move";
    ev.dataTransfer.setData("text/plain", item.dataset.id);
  });
  raiz.addEventListener("dragend", () => {
    arrastado?.classList.remove("arrastando");
    $$(".zona-soltar.sobre", raiz).forEach(z => z.classList.remove("sobre"));
  });
  $$(".zona-soltar", raiz).forEach(zona => {
    zona.addEventListener("dragover", (ev) => { ev.preventDefault(); zona.classList.add("sobre"); });
    zona.addEventListener("dragleave", () => zona.classList.remove("sobre"));
    zona.addEventListener("drop", (ev) => {
      ev.preventDefault();
      zona.classList.remove("sobre");
      const id = ev.dataTransfer.getData("text/plain");
      if (id) aoSoltar(id, zona);
    });
  });
}

// Exportar: PDF (impressão do navegador), PNG (foto da tela) e CSV (planilha)
function ativarExportar(nomeArquivo) {
  $$("[data-formato]").forEach(b => b.addEventListener("click", async () => {
    b.closest("details")?.removeAttribute("open");
    const formato = b.dataset.formato;
    if (formato === "pdf") { window.print(); return; }
    if (formato === "csv") {
      const tabela = $$("main table").find(t => t.offsetParent !== null) || $("main table");
      if (!tabela) { aviso("Não há tabela nesta tela para exportar."); return; }
      const linhas = $$("tr", tabela).map(tr => $$("th,td", tr)
        .map(c => `"${c.textContent.trim().replace(/\s+/g, " ").replace(/"/g, '""')}"`).join(";"));
      baixar(new Blob(["﻿" + linhas.join("\n")], { type: "text/csv;charset=utf-8" }), nomeArquivo + ".csv");
      return;
    }
    if (formato === "png") {
      try {
        if (!window.html2canvas) await carregarScriptExterno("https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js");
        const tela = await window.html2canvas($("main"), { backgroundColor: getComputedStyle(document.body).backgroundColor });
        tela.toBlob(blob => baixar(blob, nomeArquivo + ".png"));
      } catch (e) { aviso("Não foi possível gerar o PNG (precisa de internet)."); }
    }
  }));
}
function carregarScriptExterno(src) {
  return new Promise((ok, erro) => { const s = h("script", { src }); s.onload = ok; s.onerror = erro; document.head.append(s); });
}
function baixar(blob, nome) {
  const a = h("a", { href: URL.createObjectURL(blob), download: nome });
  document.body.append(a); a.click(); a.remove();
}

function preencherSelect(select, opcoes, manterPrimeira = true) {
  if (!select) return;
  const primeira = manterPrimeira ? select.options[0] : null;
  select.replaceChildren(...(primeira ? [primeira] : []), ...opcoes.map(([valor, texto]) => h("option", { value: valor, texto })));
}

/* ---------- 5. PÁGINAS ---------- */
const paginas = {};

/* ===== Login (index.html) ===== */
paginas.index = async () => {
  if (Banco.modo === "java") {
    mostrarMensagem("#aviso-modo", "API Java conectada. ATENÇÃO: autenticação temporariamente desativada; a senha não é validada. Use somente em ambiente local de desenvolvimento.");
    $("#senha").required = false;
    const recuperar = $('a[href="recuperar-senha.html"]');
    if (recuperar) recuperar.hidden = true;
  }
  // Veio redirecionado porque ainda não foi aprovado?
  if (parametro("aguardando")) {
    mostrarMensagem("#erro-login", "Seu cadastro ainda não foi aprovado. " +
      "Aguarde o Gestor PMO ou o Mentor.");
  }
  // Já está logado E aprovado? Vai direto para o painel
  const logado = await Banco.usuarioAtual();
  if (logado && logado.status === "ativo") {
    location.href = "dashboard.html";
    return;
  }

  $("#mostrar-senha")?.addEventListener("change", (ev) => { $("#senha").type = ev.target.checked ? "text" : "password"; });

  $("#form-login").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    mostrarMensagem("#erro-login", "");
    const botao = $("button[type=submit]", ev.target);
    try {
      await comBotaoOcupado(botao, () => Banco.entrar($("#usuario").value, $("#senha").value));
      location.href = "dashboard.html";
    } catch (e) { mostrarMensagem("#erro-login", e.message); }
  });
};

/* ===== Criar acesso (cadastro.html) ===== */
paginas.cadastro = async () => {
  const setoresCadastro = await Banco.listar("setores").catch(() => []);
  preencherSelect($("#cad-area"), [["", "Selecione seu setor"], ...setoresCadastro.filter(s => s.ativo !== false).map(s => [s.id, s.nome])], false);
  const atualizarObrigatoriedadeSetor = () => { $("#cad-area").required = $("#cad-cargo").value === "colaborador"; };
  $("#cad-cargo").addEventListener("change", atualizarObrigatoriedadeSetor);
  atualizarObrigatoriedadeSetor();
  const senha = $("#cad-senha"), confirma = $("#cad-senha2");
  senha.required = false; confirma.required = false;
  senha.closest("fieldset").hidden = true;
  // As duas senhas precisam ser iguais (mensagem aparece no próprio campo)
  const conferir = () => confirma.setCustomValidity(confirma.value && confirma.value !== senha.value ? "As senhas não são iguais." : "");
  senha.addEventListener("input", conferir);
  confirma.addEventListener("input", conferir);

  $("#form-cadastro").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    conferir();
    if (!ev.target.reportValidity()) return;
    mostrarMensagem("#erro-cadastro", "");
    const dados = Object.fromEntries(new FormData(ev.target));
    const erroTurno = erroDoTurno(dados.cargo, dados.turnoInicio, dados.turnoFim);
    if (erroTurno) { mostrarMensagem("#erro-cadastro", erroTurno); return; }
    try {
      const perfil = await comBotaoOcupado($("button[type=submit]", ev.target), () => Banco.cadastrarConta(dados));
      // A mensagem muda conforme o caso
      let texto = "Cadastro concluído! Você é o primeiro com acesso total e já pode entrar.";
      if (perfil.status === "pendente" && perfil.papel === "colaborador") {
        texto = "Cadastro enviado! Você entra assim que um Gestor PMO ou a " +
          "Mentoria aprovar e colocar você em um projeto.";
      } else if (perfil.status === "pendente" && perfil.papel === "gestor") {
        texto = "Cadastro enviado! Você entra assim que um Gestor PMO ou o Mentor aprovar.";
      } else if (perfil.status === "pendente") {
        texto = "Cadastro enviado! Você entra assim que um Mentor ou Líder de PMO aprovar.";
      }
      mostrarMensagem("#sucesso-cadastro", texto);
      ev.target.reset();
      const entrouDireto = perfil.status === "ativo";
      setTimeout(() => {
        location.href = entrouDireto ? "dashboard.html" : "index.html";
      }, 3500);
    } catch (e) { mostrarMensagem("#erro-cadastro", e.message); }
  });
};

/* ===== Recuperar senha ===== */
paginas["recuperar-senha"] = async () => {
  $("#form-recuperar").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    mostrarMensagem("#erro-recuperar", ""); mostrarMensagem("#sucesso-recuperar", "");
    try {
      await comBotaoOcupado($("button[type=submit]", ev.target), () => Banco.recuperarSenha($("#rec-email").value.trim()));
      mostrarMensagem("#sucesso-recuperar", "A recuperação de senha será habilitada quando a autenticação for integrada ao backend.");
    } catch (e) { mostrarMensagem("#erro-recuperar", e.message); }
  });
};

/* ===== Dashboard ===== */
paginas.dashboard = async () => {
  // Cada papel vê só o que é dele (ver filtrarPorAcesso)
  const { eu, projetos, grupos, tarefas, notificacoes } = await dadosVisiveis();
  // Auditoria (quem fez o quê) só aparece para o Mentor
  let auditoria = [];
  if (papelEfetivo(eu) === "coordenador") {
    auditoria = await Banco.listar("auditoria").catch(() => []);
  }
  const comStatus = projetos.map(p => ({ ...p, status: statusDo(p, tarefas) }));

  const contadores = {
    "projetos-ativos": comStatus.filter(p => p.status !== "concluido").length,
    "grupos": grupos.length,
    "demandas": tarefas.filter(t => t.etapa !== "concluido").length,
    "prazos": comStatus.filter(p => p.status === "atencao" || p.status === "critico").length,
    "aprovacao": tarefas.filter(t => t.etapa === "pendente-aprovacao").length,
  };
  $$("[data-contador]").forEach(el => { el.textContent = contadores[el.dataset.contador] ?? 0; });

  // Aguardando aprovação: Aprovar (vai para Concluído) ou Devolver (volta para Iniciado)
  function desenharAprovacoes() {
    const pendentes = tarefas.filter(t => t.etapa === "pendente-aprovacao")
      .sort((a, b) => (a.prazo || "").localeCompare(b.prazo || ""));
    $("[data-contador=aprovacao]").textContent = pendentes.length;
    $("#lista-aprovacoes").replaceChildren(...(pendentes.length ? pendentes.map(t => {
      const p = projetos.find(x => x.id === t.projetoId);
      const decidir = async (etapa) => {
        try {
          await Banco.salvar("tarefas", { etapa }, t.id);
          await Banco.registrar(`${etapa === "concluido" ? "Aprovou" : "Devolveu"} "${t.titulo}" (#${p?.codigo})`);
          await Banco.notificar("kanban",
            etapa === "concluido" ? `"${t.titulo}" foi aprovada (#${p?.codigo})` : `"${t.titulo}" foi devolvida para Iniciado (#${p?.codigo})`,
            `projeto-detalhe.html?id=${t.projetoId}#kanban`);
          t.etapa = etapa;
          desenharAprovacoes();
          aviso(etapa === "concluido" ? "Tarefa aprovada e concluída." : "Tarefa devolvida para Iniciado.");
        } catch (e) { aviso(e.message); }
      };
      return h("li", {},
        h("div", {},
          h("a", { href: `projeto-detalhe.html?id=${t.projetoId}#kanban`, texto: t.titulo }),
          h("small", { texto: ` · #${p?.codigo || "?"} · ${t.responsavel || "sem responsável"}${t.prazo ? " · prazo " + dataBR(t.prazo) : ""}` })),
        h("div", { class: "acoes-aprovacao" },
          h("button", { type: "button", class: "btn btn-primario btn-pequeno", texto: "Aprovar", onclick: () => decidir("concluido") }),
          h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Devolver", onclick: () => decidir("iniciado") })));
    }) : [h("li", { class: "vazio", texto: "Nada aguardando aprovação." })]));
  }
  if (podeConcluir(eu)) desenharAprovacoes();

  // Rosca: cada status vira uma "fatia" de um conic-gradient
  const cores = { "em-dia": "#1E8E4F", "atencao": "#E0A100", "critico": "#C62F2F", "nao-iniciado": "#8A93A6", "concluido": "#0540F2" };
  const total = comStatus.length || 1;
  let acumulado = 0;
  const fatias = Object.keys(NOMES_STATUS).map(s => {
    const qtd = comStatus.filter(p => p.status === s).length;
    const ini = acumulado; acumulado += (qtd / total) * 100;
    return `${cores[s]} ${ini}% ${acumulado}%`;
  });
  $("#rosca-status")?.style.setProperty("--fatias", `conic-gradient(${fatias.join(", ")})`);
  $("#legenda-status")?.replaceChildren(...Object.keys(NOMES_STATUS).map(s => {
    const qtd = comStatus.filter(p => p.status === s).length;
    return h("li", {}, selo(s), ` ${qtd} ${qtd === 1 ? "projeto" : "projetos"}`);
  }));

  // Atividades: as 5 mais recentes entre notificações e auditoria
  const eventos = [
    ...notificacoes.map(n => ({ texto: n.mensagem, link: n.link || "notificacoes.html", data: n.data })),
    ...auditoria.map(a => ({ texto: `${a.usuario}: ${a.acao}`, link: "", data: a.data })),
  ].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 5);
  $("#feed-atividades")?.replaceChildren(...(eventos.length ? eventos.map(e => h("li", {},
    e.link ? h("a", { href: e.link, texto: e.texto }) : h("span", { texto: e.texto }),
    h("time", { datetime: e.data, texto: tempoRelativo(e.data) }))) : [h("li", { texto: "Nenhuma atividade ainda." })]));
};

/* ===== Projetos (lista) ===== */
paginas.projetos = async () => {
  const { eu, projetos, grupos, tarefas } = await dadosVisiveis();
  const lista = projetos.map(p => ({
    ...p, status: statusDo(p, tarefas), progresso: progressoDo(p, tarefas),
    grupoNome: grupos.find(g => g.id === p.grupoId)?.nome || "",
  }));

  preencherSelect($("#filtro-grupo"), grupos.map(g => [g.id, g.nome]));
  preencherSelect($("#filtro-gestor"), [...new Set(projetos.map(p => p.responsavel).filter(Boolean))].sort().map(n => [n, n]));

  const estado = { texto: parametro("q") || "", grupo: "", responsavel: "", aba: "todos", ordem: "codigo", direcao: 1 };
  $("#busca-projeto").value = estado.texto;

  const passaNaAba = (p) => ({
    todos: true,
    andamento: p.status === "em-dia" || p.status === "atencao",
    atrasados: p.status === "critico",
    concluidos: p.status === "concluido",
  })[estado.aba];

  function desenhar() {
    const termo = estado.texto.toLowerCase().replace("#", "");
    const filtrados = lista
      .filter(p => !termo || `${p.codigo} ${p.nome} ${p.responsavel} ${p.grupoNome}`.toLowerCase().includes(termo))
      .filter(p => !estado.grupo || p.grupoId === estado.grupo)
      .filter(p => !estado.responsavel || p.responsavel === estado.responsavel)
      .filter(p => !soMeus() || souResponsavelDe(eu, p))
      .filter(passaNaAba)
      .sort((a, b) => {
        const x = a[estado.ordem], y = b[estado.ordem];
        return (typeof x === "number" ? x - y : String(x || "").localeCompare(String(y || ""))) * estado.direcao;
      });

    definirTexto("#total-projetos", filtrados.length);
    $("#tabela-projetos").replaceChildren(...(filtrados.length ? filtrados.map(p => h("tr", {},
      h("td", { texto: "#" + p.codigo }),
      h("td", {}, h("a", { href: `projeto-detalhe.html?id=${p.id}`, texto: p.nome })),
      h("td", {}, selo(p.status)),
      h("td", { texto: p.responsavel || "—" }),
      h("td", {}, h("progress", { value: p.progresso, max: 100, texto: p.progresso + "%" }), ` ${p.progresso}%`),
      h("td", {}, h("time", { datetime: p.prazo, texto: dataBR(p.prazo) })),
    )) : [h("tr", {}, h("td", { colspan: 6, class: "vazio", texto: "Nenhum projeto encontrado com esses filtros." }))]));

    $("#cartoes-projetos").replaceChildren(...filtrados.map(p => h("li", {},
      h("a", { class: "cartao-projeto", href: `projeto-detalhe.html?id=${p.id}` },
        h("article", {},
          h("h3", {}, p.nome + " ", h("small", { texto: "#" + p.codigo })),
          selo(p.status),
          h("progress", { value: p.progresso, max: 100, texto: p.progresso + "%" }),
          h("p", {}, `${p.progresso}% concluído · Prazo `, h("time", { datetime: p.prazo, texto: dataBR(p.prazo) })))))));
  }

  // Filtros: atualizam a lista enquanto a pessoa digita/escolhe
  $("#form-filtros").addEventListener("submit", (ev) => ev.preventDefault());
  $("#busca-projeto").addEventListener("input", (ev) => { estado.texto = ev.target.value; desenhar(); });
  $("#filtro-grupo").addEventListener("change", (ev) => { estado.grupo = ev.target.value; desenhar(); });
  $("#filtro-gestor").addEventListener("change", (ev) => { estado.responsavel = ev.target.value; desenhar(); });
  const escolherAba = ativarBotoesFiltro($(".abas-filtro:not(#visao-minha)"), (aba) => { estado.aba = aba; desenhar(); });
  const soMeus = ativarSoMeus(eu, () => desenhar());

  // Ordenar ao clicar no cabeçalho
  $$("th[data-ordenar]").forEach(th => {
    th.tabIndex = 0;
    const ordenar = () => {
      estado.direcao = estado.ordem === th.dataset.ordenar ? -estado.direcao : 1;
      estado.ordem = th.dataset.ordenar;
      $$("th[data-ordenar]").forEach(x => x.removeAttribute("aria-sort"));
      th.setAttribute("aria-sort", estado.direcao === 1 ? "ascending" : "descending");
      desenhar();
    };
    th.addEventListener("click", ordenar);
    th.addEventListener("keydown", (ev) => { if (ev.key === "Enter") ordenar(); });
  });

  // Lista ou Ícones (lembra a escolha; a mesma preferência de Configurações)
  const trocarVisao = (visao) => {
    $("#visao-lista").hidden = visao !== "lista";
    $("#visao-icones").hidden = visao !== "icones";
    localStorage.setItem(CHAVE_VISAO, visao);
  };
  const visaoSalva = localStorage.getItem(CHAVE_VISAO) || "lista";
  $$("input[name=visao]").forEach(r => {
    r.checked = r.value === visaoSalva;
    r.addEventListener("change", () => trocarVisao(r.value));
  });
  trocarVisao(visaoSalva);

  // Links do Dashboard chegam com ?filtro=...
  const deFora = { ativos: "andamento", pendentes: "andamento", atrasados: "atrasados", concluidos: "concluidos" }[parametro("filtro")];
  if (deFora) escolherAba(deFora); else desenhar();

  ativarExportar("projetos-plastplus");
};

/* ===== Novo / editar projeto ===== */
paginas["projeto-form"] = async () => {
  const { eu, grupos, usuarios, todos } = await dadosVisiveis();
  // Setores cadastrados (em ordem alfabética) viram as opções da lista
  const setores = (await Banco.listar("setores").catch(() => []))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  preencherSelect($("#proj-setor"), setores.map(st => [st.id, st.nome]));
  const souCoordenador = papelEfetivo(eu) === "coordenador";
  const projetos = todos.projetos;          // todos: para calcular o próximo código

  // Gestor PMO responsável: o Gestor PMO que cria fica com o projeto
  // (campo travado). Líder de PMO e Mentor escolhem entre os Gestores PMO.
  const ativosDo = (papel) => todos.usuarios
    .filter(u => u.status === "ativo" && u.papel === papel)
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const gestores = souCoordenador ? ativosDo("gestor") : [eu];
  preencherSelect($("#proj-gestor"), gestores.map(u => [u.id, u.nome]));
  $("#proj-gestor").value = souCoordenador ? "" : eu.id;
  $("#proj-gestor").disabled = !souCoordenador;     // Gestor PMO não troca o responsável
  // Líder de PMO e Mentor de Projetos do projeto (sempre pedidos)
  preencherSelect($("#proj-lider-pmo"), ativosDo("gestor_geral").map(u => [u.id, u.nome]));
  preencherSelect($("#proj-mentor"), ativosDo("coordenador").map(u => [u.id, u.nome]));
  // Quem cria sendo Líder de PMO ou Mentor já vem marcado no próprio campo
  if (eu.papel === "gestor_geral") $("#proj-lider-pmo").value = eu.id;
  if (eu.papel === "coordenador") $("#proj-mentor").value = eu.id;
  // Grupo: só os livres (sem projeto) ou o que já é deste projeto
  const idEditando = parametro("id");
  const livres = grupos.filter(g => !g.projetoId || g.projetoId === idEditando);
  preencherSelect($("#proj-grupo"), livres.map(g => [g.id, g.nome]));

  const id = parametro("id");
  const projeto = id ? projetos.find(p => p.id === id) : null;
  // Editar: só o Mentor ou o Gestor líder daquele projeto
  const possoEditar = projeto && (souCoordenador || projeto.gestorId === eu.id);
  if (id && !possoEditar) {
    semAcesso("#titulo-form", "Você não é o líder deste projeto.");
    return;
  }
  if (projeto) {
    definirTexto("#titulo-form", `Editar projeto #${projeto.codigo}`);
    document.title = `Editar projeto · PlatPlus +`;
    definirTexto("#btn-salvar", "Salvar alterações");
    $("#proj-id").value = projeto.id;
    $("#proj-nome").value = projeto.nome || "";
    $("#proj-setor").value = projeto.setor || "";
    $("#proj-inicio").value = projeto.inicio || "";
    $("#proj-prazo").value = projeto.prazo || "";
    // Responsável antigo que não está na lista (ex.: mudou de cargo): mostra mesmo assim
    const resp = todos.usuarios.find(u => u.id === projeto.gestorId);
    if (resp && !$(`#proj-gestor option[value="${resp.id}"]`)) $("#proj-gestor").append(h("option", { value: resp.id, texto: resp.nome }));
    if (projeto.gestorId) $("#proj-gestor").value = projeto.gestorId;
    $("#proj-lider-pmo").value = projeto.liderPmoId || "";
    $("#proj-mentor").value = projeto.mentorId || "";
    $("#proj-grupo").value = projeto.grupoId || "";
    $("#proj-descricao").value = projeto.descricao || "";
    $("#proj-pasta").value = projeto.pastaDrive || "";
  } else {
    $("#proj-inicio").value = hoje();
  }

  // O prazo não pode ser antes do início
  const conferirDatas = () => $("#proj-prazo").setCustomValidity(
    $("#proj-prazo").value && $("#proj-prazo").value < $("#proj-inicio").value ? "O prazo precisa ser depois do início." : "");
  $("#proj-inicio").addEventListener("change", conferirDatas);
  $("#proj-prazo").addEventListener("change", conferirDatas);

  $("#form-projeto").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    conferirDatas();
    if (!ev.target.reportValidity()) return;
    const f = Object.fromEntries(new FormData(ev.target));
    // Campo desabilitado NÃO entra no FormData: lemos o select direto
    const gestorId = $("#proj-gestor").value;
    const lider = todos.usuarios.find(u => u.id === gestorId);
    const dados = {
      nome: f.nome.trim(),
      setor: f.setor,
      inicio: f.inicio,
      prazo: f.prazo,
      gestorId,                                  // Gestor PMO responsável (enxerga)
      responsavel: lider ? lider.nome : "",      // o nome, para mostrar
      liderPmoId: f.liderPmo,                    // Líder de PMO do projeto
      mentorId: f.mentor,                        // Mentor de Projetos do projeto
      grupoId: f.grupo || "",
      descricao: f.descricao.trim(),
      pastaDrive: (f.pastaDrive || "").trim(),
    };
    try {
      const novoId = await comBotaoOcupado($("#btn-salvar"), async () => {
        if (projeto) {
          const grupoAntes = projeto.grupoId || "";
          await Banco.salvar("projetos", dados, projeto.id);
          // Trocou o grupo? Desliga o antigo e liga o novo (os integrantes vão junto)
          if (grupoAntes !== dados.grupoId) {
            const velho = todos.grupos.find(g => g.id === grupoAntes);
            if (velho) await ligarGrupoAoProjeto(velho, "", todos);
            const novoG = todos.grupos.find(g => g.id === dados.grupoId);
            if (novoG) await ligarGrupoAoProjeto(novoG, projeto.id, todos);
          }
          await Banco.registrar(`Editou o projeto #${projeto.codigo}`);
          return projeto.id;
        }
        // O próximo número (#1811...) vem do banco: o Gestor não vê os projetos dos outros
        const codigo = await Banco.proximoCodigo();
        // Sprints de 2 semanas do início até o prazo (dá para ajustar na aba Sprints)
        const sprints = gerarSprints(dados.inicio, dados.prazo);
        const novo = { ...dados, codigo, sprints, arquivos: [], criadoPor: eu.id };
        const id = await Banco.salvar("projetos", novo);
        await Banco.registrar(`Criou o projeto #${codigo}`);
        // Liga o grupo escolhido: os integrantes dele passam a estar neste projeto
        const grupoEscolhido = todos.grupos.find(g => g.id === dados.grupoId);
        if (grupoEscolhido) await ligarGrupoAoProjeto(grupoEscolhido, id, todos);
        return id;
      });
      location.href = `projeto-detalhe.html?id=${novoId}`;
    } catch (e) { mostrarMensagem("#erro-form", e.message); }
  });
};

/* ===== Detalhe do projeto + Kanban ===== */
paginas["projeto-detalhe"] = async () => {
  let { eu, projetos, grupos, usuarios, tarefas, todos } = await dadosVisiveis();
  const setores = await Banco.listar("setores").catch(() => []);
  const pedido = parametro("id");
  const maisNovo = projetos.sort((a, b) => b.codigo - a.codigo)[0];
  const projeto = pedido ? projetos.find(p => p.id === pedido) : maisNovo;
  ativarAbas();
  // Pediu um projeto que não é seu (até digitando o id no endereço)? Bloqueia
  if (pedido && !projeto) {
    semAcesso("#proj-nome", "Você não participa deste projeto.");
    return;
  }
  if (!projeto) { definirTexto("#proj-nome", "Nenhum projeto para mostrar"); return; }

  // Quem pode mexer em sprints e equipe: Mentor ou o Gestor líder do projeto
  const souCoordenador = papelEfetivo(eu) === "coordenador";
  const podeGerir = souCoordenador ||
    (papelEfetivo(eu) === "gestor" && projeto.gestorId === eu.id);

  const grupo = grupos.find(g => g.id === projeto.grupoId);
  let membros = equipeDo(projeto, usuarios);
  document.title = `${projeto.nome} · PlatPlus +`;
  $("#link-editar").href = `projeto-form.html?id=${projeto.id}`;

  // Recalcula TUDO da visão geral. É chamada sempre que uma tarefa
  // é criada ou movida, e quando as datas das sprints mudam.
  function desenharCabecalho() {
    const lista = tarefasDo(projeto, tarefas);
    const status = statusDo(projeto, tarefas);
    const progresso = progressoDo(projeto, tarefas);
    const sprint = sprintAtual(projeto);
    definirTexto("#proj-trilha", "#" + projeto.codigo);
    definirTexto("#proj-nome", projeto.nome);
    definirTexto("#proj-codigo", "#" + projeto.codigo);
    $("#proj-status").replaceWith(Object.assign(selo(status), { id: "proj-status" }));
    $("#proj-progresso").value = progresso;
    definirTexto("#proj-progresso-texto", progresso + "%");
    const qtdSprints = (projeto.sprints || []).length;
    definirTexto("#proj-sprint-atual", sprint ? `Sprint ${sprint.numero} de ${qtdSprints}` : "Sem sprints");

    // Totais do projeto, por coluna do Kanban
    definirTexto("#tot-tarefas", lista.length);
    Object.keys(NOMES_ETAPA).forEach(etapa =>
      definirTexto(`#tot-${etapa}`, lista.filter(t => t.etapa === etapa).length));

    // Saúde da sprint atual
    const daSprint = lista.filter(t => !sprint || Number(t.sprint) === sprint.numero);
    definirTexto("#saude-titulo", sprint ? `Sprint ${sprint.numero}` : "sprint atual");
    definirTexto("#saude-total", daSprint.length);
    definirTexto("#saude-entregues", daSprint.filter(t => t.etapa === "concluido").length);
    definirTexto("#saude-atrasadas", daSprint.filter(atrasada).length);
    definirTexto("#saude-prazo", daSprint.filter(t => t.etapa !== "concluido" && !atrasada(t)).length);
  }

  // Detalhes
  function desenharDetalhes() {
    definirTexto("#det-inicio", dataBR(projeto.inicio));
    definirTexto("#det-prazo", dataBR(projeto.prazo));
    // Líder: pelo id (novo) ou pelo nome (projetos antigos)
    const resp = usuarios.find(u => u.id === projeto.gestorId) ||
      usuarios.find(u => u.nome === projeto.responsavel);
    $("#det-responsavel").replaceChildren(resp
      ? h("a", { href: `pessoa-perfil.html?id=${resp.id}`, texto: resp.nome })
      : (projeto.responsavel || "—"));
    // Líder de PMO e Mentor do projeto (o nome vem da lista completa de pessoas)
    const linkPessoa = (id) => {
      const u = todos.usuarios.find(x => x.id === id);
      return u ? h("a", { href: `pessoa-perfil.html?id=${u.id}`, texto: u.nome }) : "A definir";
    };
    $("#det-lider-pmo").replaceChildren(linkPessoa(projeto.liderPmoId));
    $("#det-mentor").replaceChildren(linkPessoa(projeto.mentorId));
    definirTexto("#det-turno", grupo ? turnoTexto(turnoDoGrupo(grupo, todos.usuarios)) : "Sem grupo (o turno vem dos integrantes do grupo)");
    definirTexto("#det-setor", nomeDoSetor(setores, projeto.setor));
    $("#det-grupo").replaceChildren(grupo
      ? h("a", { href: `grupo-detalhe.html?id=${grupo.id}`, texto: grupo.nome })
      : "Sem grupo");
    definirTexto("#det-integrantes", membros.length);
    definirTexto("#det-descricao", projeto.descricao || "");
    // Sugestões de responsável da tarefa: a equipe
    $("#lista-pessoas").replaceChildren(...membros.map(u => h("option", { value: u.nome })));
  }

  // ---------- Sprints ----------
  // "rascunho" guarda as datas enquanto a pessoa edita (só vai ao banco no Salvar)
  let rascunho = (projeto.sprints || []).map(s => ({ ...s }));

  function statusDaSprint(s) {
    const daSprint = tarefasDo(projeto, tarefas).filter(t => Number(t.sprint) === s.numero);
    const feitas = daSprint.filter(t => t.etapa === "concluido").length;
    if (!daSprint.length || diasAte(s.inicio) > 0) return "nao-iniciado";
    if (feitas === daSprint.length) return "concluido";
    if (daSprint.some(atrasada)) return diasAte(s.fim) < 0 ? "critico" : "atencao";
    return "em-dia";
  }

  // Campo de data que atualiza o rascunho quando muda
  function campoData(s, campo) {
    return h("input", {
      type: "date", value: s[campo], required: true,
      "aria-label": `${campo === "inicio" ? "Início" : "Fim"} da Sprint ${s.numero}`,
      onchange: (ev) => { s[campo] = ev.target.value; },
    });
  }

  function desenharSprints() {
    $("#tabela-sprints").replaceChildren(...rascunho.map(s => {
      const daSprint = tarefasDo(projeto, tarefas).filter(t => Number(t.sprint) === s.numero);
      const periodo = podeGerir
        ? h("td", {}, campoData(s, "inicio"), " a ", campoData(s, "fim"))
        : h("td", { texto: `${dataBR(s.inicio)} a ${dataBR(s.fim)}` });
      return h("tr", {},
        h("th", { scope: "row", texto: `Sprint ${s.numero}` }),
        periodo,
        h("td", {}, selo(statusDaSprint(s))),
        h("td", { texto: daSprint.filter(t => t.etapa === "concluido").length }),
        h("td", { texto: daSprint.filter(atrasada).length }));
    }));
  }

  // Nova sprint: começa no dia seguinte ao fim da última e dura 2 semanas
  $("#btn-nova-sprint").addEventListener("click", () => {
    const ultima = rascunho[rascunho.length - 1];
    const inicio = ultima ? somarDias(ultima.fim, 1) : (projeto.inicio || hoje());
    rascunho.push({ numero: rascunho.length + 1, inicio, fim: somarDias(inicio, 13) });
    desenharSprints();
    aviso("Sprint adicionada. Clique em Salvar datas para gravar.");
  });

  $("#form-sprints").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!podeGerir) return;
    // Confere: fim depois do início, e sem sobrepor a sprint anterior
    for (const [i, s] of rascunho.entries()) {
      if (!s.inicio || !s.fim || s.fim < s.inicio) {
        aviso(`Sprint ${s.numero}: o fim precisa ser depois do início.`);
        return;
      }
      if (i > 0 && s.inicio <= rascunho[i - 1].fim) {
        aviso(`Sprint ${s.numero} começa antes de a Sprint ${s.numero - 1} terminar.`);
        return;
      }
    }
    try {
      await comBotaoOcupado($("#btn-salvar-sprints"), async () => {
        projeto.sprints = rascunho.map(s => ({ ...s }));
        await Banco.salvar("projetos", { sprints: projeto.sprints }, projeto.id);
        await Banco.registrar(`Alterou as datas das sprints do projeto #${projeto.codigo}`);
        await Banco.notificar("sprint", `Datas das sprints do projeto #${projeto.codigo} foram atualizadas`,
          `projeto-detalhe.html?id=${projeto.id}#sprints`);
      });
      preencherSprints();
      desenharSprints(); desenharCabecalho(); desenharKanban(); desenharArquivos();
      aviso("Datas das sprints salvas.");
    } catch (e) { aviso(e.message); }
  });

  // ---------- Equipe (árvore) ----------
  // Projetos para onde posso mover alguém (os que eu enxergo, menos este)
  const destinos = projetos.filter(p => p.id !== projeto.id)
    .sort((a, b) => b.codigo - a.codigo);

  async function aplicar(u, mudou, texto) {
    try {
      const grupoAntes = u.grupoId;
      await Banco.salvar("usuarios", mudou, u.id);
      Object.assign(u, mudou);
      await soltarLideranca(u, grupoAntes, todos);
      await Banco.registrar(texto);
      membros = equipeDo(projeto, usuarios);
      desenharEquipe(); desenharDetalhes();
      aviso(texto + ".");
    } catch (e) { aviso(e.message); }
  }

  function moverPara(u, destinoId) {
    const destino = projetos.find(p => p.id === destinoId);
    if (!destino) { aviso("Escolha o projeto de destino."); return; }
    aplicar(u, mudancasAoEntrar(u, destino, todos),
      `Moveu ${u.nome} do #${projeto.codigo} para o #${destino.codigo}`);
  }

  function remover(u) {
    if (!confirm(`Tirar ${u.nome} do projeto? A pessoa fica sem projeto e sem grupo.`)) return;
    aplicar(u, mudancasAoSair(u, projeto), `Removeu ${u.nome} do projeto #${projeto.codigo}`);
  }

  function porNoGrupo(u) {
    if (ocupacaoDo(grupo, todos, u) >= (grupo.capacidade || 4)) {
      aviso(`O ${grupo.nome} já está na capacidade máxima.`);
      return;
    }
    aplicar(u, { grupoId: grupo.id }, `Colocou ${u.nome} no ${grupo.nome}`);
  }

  function acoesDe(u) {
    const escolha = h("select", { "aria-label": `Mover ${u.nome} para` },
      h("option", { value: "", texto: "Mover para..." }),
      ...destinos.map(p => h("option", { value: p.id, texto: `#${p.codigo} · ${p.nome}` })));
    return h("span", { class: "acoes-pessoa" },
      grupo && u.grupoId !== grupo.id
        ? h("button", { type: "button", class: "btn btn-secundario", texto: `Pôr no ${grupo.nome}`,
            onclick: () => porNoGrupo(u) })
        : null,
      escolha,
      h("button", { type: "button", class: "btn btn-secundario", texto: "Mover",
        onclick: () => moverPara(u, escolha.value) }),
      h("button", { type: "button", class: "btn btn-contorno", texto: "Remover",
        onclick: () => remover(u) }));
  }

  // Uma pessoa na árvore: nome, papel no grupo e (se eu puder) as ações
  function folha(u) {
    const papel = grupo && u.id === grupo.liderId ? "Líder do grupo" : "Colaborador";
    return h("li", {}, h("span", { class: "pessoa-arvore" },
      h("a", { href: `pessoa-perfil.html?id=${u.id}`, texto: u.nome }), ` · ${papel}`,
      podeGerir ? acoesDe(u) : null));
  }

  function desenharEquipe() {
    const ordem = (a, b) => (grupo && a.id === grupo.liderId ? -1 : 0) -
      (grupo && b.id === grupo.liderId ? -1 : 0) || a.nome.localeCompare(b.nome);
    const doGrupo = grupo ? membros.filter(u => u.grupoId === grupo.id).sort(ordem) : [];
    const semGrupo = membros.filter(u => !grupo || u.grupoId !== grupo.id).sort(ordem);
    const lider = todos.usuarios.find(u => u.id === projeto.gestorId);

    // Nó do grupo (ou o convite para criar um)
    const noGrupo = grupo
      ? h("li", {}, h("span", { class: "no-arvore no-grupo" },
          h("a", { href: `grupo-detalhe.html?id=${grupo.id}`, texto: grupo.nome }),
          ` · ${ocupacaoDo(grupo, todos)} de ${grupo.capacidade} integrantes`),
          h("ul", {}, ...(doGrupo.length ? doGrupo.map(folha)
            : [h("li", { texto: "Grupo ainda sem integrantes." })])))
      : h("li", {}, h("span", { class: "no-arvore no-sem-grupo", texto: "Nenhum grupo neste projeto" }),
          podeGerir ? h("span", {}, " ", h("a", { class: "btn btn-secundario",
            href: `grupo-form.html?projeto=${projeto.id}`, texto: "Criar grupo para este projeto" })) : null);

    // Pessoas do projeto que ainda não estão no grupo
    const noSemGrupo = semGrupo.length
      ? h("li", {}, h("span", { class: "no-arvore no-sem-grupo", texto: "No projeto, sem grupo" }),
          h("ul", {}, ...semGrupo.map(folha)))
      : null;

    $("#arvore-equipe").replaceChildren(h("ul", {},
      h("li", {}, h("span", { class: "no-arvore",
          texto: `#${projeto.codigo} · ${projeto.nome} — Gestor PMO: ${lider?.nome || projeto.responsavel || "a definir"}` }),
        h("ul", {}, noGrupo, noSemGrupo))));

    // Quem pode entrar: estagiários aprovados que eu enxergo e ainda não estão aqui
    const base = souCoordenador ? todos.usuarios : usuarios;
    const codigoDe = id => todos.projetos.find(p => p.id === id)?.codigo;
    const fora = base.filter(u => u.status === "ativo" && u.papel === "colaborador" &&
      !membros.includes(u)).sort((a, b) => a.nome.localeCompare(b.nome));
    preencherSelect($("#add-pessoa"), fora.map(u => {
      const hoje = idsDoUsuario(u).map(codigoDe).filter(Boolean)[0];
      return [u.id, hoje ? `${u.nome} (sai do #${hoje})` : u.nome];
    }));
  }

  $("#form-add-equipe").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const u = todos.usuarios.find(x => x.id === $("#add-pessoa").value);
    if (!u || !podeGerir) return;
    if (!usuarios.includes(u)) usuarios.push(u);   // passa a aparecer na minha lista
    aplicar(u, mudancasAoEntrar(u, projeto, todos), `Adicionou ${u.nome} ao projeto #${projeto.codigo}`);
  });

  // Sprints nos dois selects do Kanban (filtro e nova tarefa)
  function preencherSprints() {
    const opcoes = (projeto.sprints || []).map(s => [String(s.numero), `Sprint ${s.numero}`]);
    const filtro = $("#filtro-sprint"), antes = filtro.value;
    preencherSelect(filtro, [["", "Todas as sprints"], ...opcoes], false);
    preencherSelect($("#tar-sprint"), opcoes, false);
    const atual = sprintAtual(projeto);
    filtro.value = antes || (atual ? String(atual.numero) : "");
    $("#tar-sprint").value = atual ? String(atual.numero) : "1";
  }

  // Kanban
  const filtroSprint = $("#filtro-sprint");
  preencherSprints();
  filtroSprint.addEventListener("change", () => {
    // Nova tarefa vai, por padrão, para a sprint que estou vendo
    if (filtroSprint.value) $("#tar-sprint").value = filtroSprint.value;
    desenharKanban();
  });

  // Quem aprova: Gestor PMO (líder) e o nível acima
  const aprova = podeConcluir(eu);

  function cartaoTarefa(t) {
    // Lista "mover para": o Estagiário não vê a opção Concluído
    const mover = h("select", { "aria-label": `Mover "${t.titulo}" para`, class: "mover-tarefa" },
      ...Object.entries(NOMES_ETAPA).map(([v, n]) => h("option", {
        value: v, selected: v === t.etapa, texto: n,
        disabled: !aprova && v === "concluido" && t.etapa !== "concluido",
      })));
    // Alternativa ao arrastar (funciona no celular e no teclado)
    mover.addEventListener("change", () => moverTarefa(t.id, mover.value));
    const pendente = t.etapa === "pendente-aprovacao";
    const seloTarefa = t.etapa === "concluido"
      ? h("span", { class: "prioridade prioridade-feito", texto: "Feito" })
      : pendente
        ? h("span", { class: "prioridade prioridade-aprovacao", texto: "Aguardando aprovação" })
        : h("span", { class: `prioridade prioridade-${t.prioridade}`, texto: NOMES_PRIORIDADE[t.prioridade] });
    // Na coluna de aprovação, quem aprova ganha dois botões rápidos
    const botoes = pendente && aprova ? h("div", { class: "acoes-aprovacao" },
      h("button", { type: "button", class: "btn btn-primario btn-pequeno", texto: "Aprovar",
        onclick: () => moverTarefa(t.id, "concluido") }),
      h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Devolver",
        onclick: () => moverTarefa(t.id, "iniciado") })) : null;
    return h("li", {}, h("article", { class: `cartao-tarefa${pendente ? " cartao-pendente" : ""}`, draggable: "true", "data-id": t.id },
      h("h4", { texto: t.titulo }),
      h("p", {}, h("abbr", { title: t.responsavel || "Sem responsável", texto: iniciais(t.responsavel) }), " · ",
        h("time", { datetime: t.prazo, texto: t.prazo ? dataBR(t.prazo).slice(0, 5) : "sem prazo" }),
        atrasada(t) ? " · atrasada" : ""),
      seloTarefa, " ", mover, botoes));
  }

  function desenharKanban() {
    const ordemPrioridade = { alta: 0, media: 1, baixa: 2 };
    const visiveis = tarefasDo(projeto, tarefas).filter(t => !filtroSprint.value || String(t.sprint) === filtroSprint.value);
    $$(".coluna-kanban").forEach(col => {
      const daColuna = visiveis.filter(t => t.etapa === col.dataset.etapa)
        .sort((a, b) => ordemPrioridade[a.prioridade] - ordemPrioridade[b.prioridade]);
      definirTexto($(".contador", col), daColuna.length);
      $("ol", col).replaceChildren(...daColuna.map(cartaoTarefa));
    });
  }

  async function moverTarefa(id, etapa) {
    const t = tarefas.find(x => x.id === id);
    if (!t || t.etapa === etapa) return;
    // REGRA DA APROVAÇÃO: só quem aprova coloca em Concluído (ou tira de lá)
    if (!aprova && (etapa === "concluido" || t.etapa === "concluido")) {
      aviso("Só o Gestor PMO (ou Mentor/Líder de PMO) conclui tarefas. Leve para Pendente de aprovação.");
      desenharKanban();                     // devolve o cartão para onde estava
      return;
    }
    const antes = statusDo(projeto, tarefas);
    const etapaAntes = t.etapa;
    t.etapa = etapa;
    desenharKanban(); desenharCabecalho(); desenharSprints();
    try {
      await Banco.salvar("tarefas", { etapa }, id);
      // Texto da auditoria conforme o caso
      let acao = `Moveu "${t.titulo}" para ${NOMES_ETAPA[etapa]}`;
      if (etapaAntes === "pendente-aprovacao" && etapa === "concluido") acao = `Aprovou "${t.titulo}"`;
      else if (etapaAntes === "pendente-aprovacao") acao = `Devolveu "${t.titulo}" para ${NOMES_ETAPA[etapa]}`;
      await Banco.registrar(`${acao} (#${projeto.codigo})`);
      // Todo movimento no Kanban vira notificação para a equipe do projeto
      let msg = `"${t.titulo}" foi para ${NOMES_ETAPA[etapa]} (#${projeto.codigo})`;
      if (etapa === "pendente-aprovacao") msg = `"${t.titulo}" aguarda aprovação (#${projeto.codigo})`;
      if (etapaAntes === "pendente-aprovacao" && etapa === "concluido") msg = `"${t.titulo}" foi aprovada (#${projeto.codigo})`;
      else if (etapaAntes === "pendente-aprovacao") msg = `"${t.titulo}" foi devolvida para ${NOMES_ETAPA[etapa]} (#${projeto.codigo})`;
      await Banco.notificar("kanban", msg, `projeto-detalhe.html?id=${projeto.id}#kanban`);
      if (etapa === "pendente-aprovacao") aviso("Tarefa enviada para aprovação do Gestor PMO.");
      if (etapaAntes === "pendente-aprovacao" && etapa === "concluido") aviso("Tarefa aprovada e concluída.");
      const depois = statusDo(projeto, tarefas);
      if (depois !== antes && (depois === "critico" || depois === "concluido")) {
        await Banco.notificar(depois === "critico" ? "critico" : "prazo", `Projeto #${projeto.codigo} passou a ${NOMES_STATUS[depois]}`, `projeto-detalhe.html?id=${projeto.id}`);
      }
    } catch (e) {
      t.etapa = etapaAntes;                 // não gravou: volta como estava
      desenharKanban(); desenharCabecalho(); desenharSprints();
      aviso(e.message);
    }
  }
  ativarArrastar($(".quadro-kanban"), (id, zona) => moverTarefa(id, zona.closest(".coluna-kanban").dataset.etapa));

  $("#form-tarefa").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    const nova = {
      projetoId: projeto.id,
      titulo: f.titulo.trim(),
      responsavel: f.responsavel.trim(),
      prazo: f.prazo,
      prioridade: f.prioridade,
      etapa: "a-fazer",
      sprint: Number(f.sprint) || 1,       // a sprint escolhida no formulário
    };
    try {
      const id = await Banco.salvar("tarefas", nova);
      tarefas.push({ id, ...nova });
      await Banco.registrar(`Criou a tarefa "${nova.titulo}" (#${projeto.codigo})`);
      await Banco.notificar("kanban", `Nova tarefa "${nova.titulo}" na Sprint ${nova.sprint} (#${projeto.codigo})`,
        `projeto-detalhe.html?id=${projeto.id}#kanban`);
      const sprintEscolhida = f.sprint;
      ev.target.reset();
      $("#tar-sprint").value = sprintEscolhida;   // mantém a sprint para a próxima
      ev.target.closest("details").removeAttribute("open");
      desenharKanban(); desenharCabecalho(); desenharSprints();
      aviso(`Tarefa adicionada em A fazer, na Sprint ${nova.sprint}.`);
    } catch (e) { aviso(e.message); }
  });

  // ---------- Arquivos: links do Drive, separados por sprint ----------
  // Cada item de projeto.arquivos = { nome, url, sprint, por, data }.
  // Itens antigos sem "sprint" vão para a sprint da data em que foram registrados.
  function sprintDoArquivo(a) {
    if (a.sprint) return Number(a.sprint);
    const s = (projeto.sprints || []).find(x => x.inicio <= a.data && a.data <= x.fim);
    return s ? s.numero : 0;                       // 0 = sem sprint
  }

  async function adicionarLink(ev, numero) {
    ev.preventDefault();
    const form = ev.target;
    const nome = form.nome.value.trim();
    const url = linkSeguro(form.link.value);
    if (!nome) { aviso("Escreva o nome do arquivo."); return; }
    if (!url) { aviso("Cole um link que comece com https:// (o link do arquivo no Drive)."); return; }
    const eu = await Banco.usuarioAtual();
    const item = { nome, url, sprint: numero, por: eu.nome, data: hoje() };
    try {
      await comBotaoOcupado($("button[type=submit]", form), async () => {
        const nova = [...(projeto.arquivos || []), item];
        await Banco.salvar("projetos", { arquivos: nova }, projeto.id);
        projeto.arquivos = nova;
        await Banco.registrar(`Adicionou o link "${nome}" na Sprint ${numero} (#${projeto.codigo})`);
        await Banco.notificar("arquivo", `Novo arquivo "${nome}" na Sprint ${numero} do projeto #${projeto.codigo}`,
          `projeto-detalhe.html?id=${projeto.id}#arquivos`);
      });
      desenharArquivos(numero);
      aviso(`Link adicionado na Sprint ${numero}.`);
    } catch (e) { aviso(e.message); }
  }

  async function removerLink(item) {
    const nova = (projeto.arquivos || []).filter(a => a !== item);
    try {
      await Banco.salvar("projetos", { arquivos: nova }, projeto.id);
      projeto.arquivos = nova;
      await Banco.registrar(`Removeu o link "${item.nome}" (#${projeto.codigo})`);
      desenharArquivos(sprintDoArquivo(item));
      aviso("Link removido.");
    } catch (e) { aviso(e.message); }
  }

  function itemArquivo(a) {
    const url = linkSeguro(a.url);
    // Remove: quem colocou o link, ou o Mentor/Líder de PMO/Gestor PMO líder
    const podeRemover = podeGerir || a.por === eu.nome;
    return h("li", {},
      url ? h("a", { href: url, target: "_blank", rel: "noopener", texto: a.nome })
          : h("span", { texto: a.nome }),
      h("small", { texto: ` · por ${a.por || "—"} em ${dataBR(a.data)}` }),
      podeRemover ? h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Remover",
        "aria-label": `Remover o link ${a.nome}`, onclick: () => removerLink(a) }) : "");
  }

  // abrir = número da sprint que deve ficar aberta (padrão: a sprint atual)
  function desenharArquivos(abrir) {
    const sprints = projeto.sprints || [];
    const atual = sprintAtual(projeto);
    const alvo = abrir ?? atual?.numero;
    const arquivos = projeto.arquivos || [];
    if (projeto.pastaDrive && linkSeguro(projeto.pastaDrive)) {
      $("#pasta-drive").replaceChildren(h("a", { href: linkSeguro(projeto.pastaDrive), target: "_blank", rel: "noopener", texto: "Abrir pasta no Drive" }));
    } else {
      $("#pasta-drive").replaceChildren(h("em", { texto: "ainda não informada. O Gestor PMO coloca em Editar projeto." }));
    }
    const secoes = sprints.map(s => {
      const daSprint = arquivos.filter(a => sprintDoArquivo(a) === s.numero);
      const idBase = `arq-s${s.numero}`;
      return h("details", { class: "sprint-arquivos", open: s.numero === alvo },
        h("summary", {},
          h("strong", { texto: `Sprint ${s.numero}` }),
          h("span", { texto: ` · ${dataBR(s.inicio)} a ${dataBR(s.fim)}` }),
          s === atual ? h("span", { class: "selo-atual", texto: "atual" }) : "",
          h("span", { class: "qtd-links", texto: `${daSprint.length} ${daSprint.length === 1 ? "link" : "links"}` })),
        h("ul", { class: "lista-arquivos" }, ...(daSprint.length ? daSprint.map(itemArquivo)
          : [h("li", { class: "vazio", texto: "Nenhum arquivo nesta sprint." })])),
        h("form", { class: "formulario-link", onsubmit: (ev) => adicionarLink(ev, s.numero) },
          h("label", { for: `${idBase}-nome`, texto: "Nome do arquivo" }),
          h("input", { type: "text", id: `${idBase}-nome`, name: "nome", placeholder: "Ex.: Protótipo da tela inicial", required: true }),
          h("label", { for: `${idBase}-link`, texto: "Link do arquivo no Drive" }),
          h("input", { type: "url", id: `${idBase}-link`, name: "link", placeholder: "https://drive.google.com/...", required: true }),
          h("button", { type: "submit", class: "btn btn-secundario", texto: "Adicionar link" })));
    });
    // Links antigos que não caem em nenhuma sprint
    const soltos = arquivos.filter(a => !sprints.some(s => s.numero === sprintDoArquivo(a)));
    if (soltos.length) {
      secoes.push(h("details", { class: "sprint-arquivos", open: true },
        h("summary", {}, h("strong", { texto: "Sem sprint" }), h("span", { class: "qtd-links", texto: `${soltos.length}` })),
        h("ul", { class: "lista-arquivos" }, ...soltos.map(itemArquivo))));
    }
    $("#sprints-arquivos").replaceChildren(...(secoes.length ? secoes
      : [h("p", { class: "dica", texto: "Este projeto ainda não tem sprints. Crie as sprints na aba Sprints." })]));
  }

  desenharCabecalho(); desenharDetalhes(); desenharSprints();
  desenharEquipe(); desenharKanban(); desenharArquivos();
  ativarExportar(`projeto-${projeto.codigo}`);
};

/* ===== Grupos (lista) ===== */
paginas.grupos = async () => {
  const { eu, grupos, projetos, tarefas, usuarios } = await dadosVisiveis();
  const campo = $("#busca-grupo");
  campo.value = parametro("q") || "";

  function desenhar() {
    const termo = campo.value.toLowerCase();
    const lista = grupos.map(g => {
      const projeto = projetos.find(p => p.id === g.projetoId);
      const lider = usuarios.find(u => u.id === g.liderId);
      const qtd = usuarios.filter(u => u.grupoId === g.id).length;
      return { g, projeto, lider, qtd, status: statusDoGrupo(g, projetos, tarefas) };
    }).filter(x => !termo || `${x.g.nome} ${x.lider?.nome || ""} ${x.projeto?.nome || ""} ${x.projeto?.codigo || ""}`.toLowerCase().includes(termo))
      .filter(x => !soMeus() || souResponsavelDe(eu, x.projeto))
      .sort((a, b) => a.g.nome.localeCompare(b.g.nome));

    $("#cartoes-grupos").replaceChildren(...(lista.length ? lista.map(x => h("li", {},
      h("article", { class: "cartao-grupo" },
        h("h2", {}, h("a", { href: `grupo-detalhe.html?id=${x.g.id}`, texto: x.g.nome })),
        selo(x.status),
        h("p", {}, "Projeto ", x.projeto ? h("a", { href: `projeto-detalhe.html?id=${x.projeto.id}`, texto: "#" + x.projeto.codigo }) : "não alocado",
          ` · Líder: ${x.lider ? x.lider.nome : "a definir"}`),
        h("meter", { min: 0, max: x.g.capacidade, value: x.qtd, texto: `${x.qtd} de ${x.g.capacidade}` }),
        h("p", { texto: `${x.qtd} de ${x.g.capacidade} integrantes` }),
        h("p", { class: "turno", texto: `Turno: ${turnoTexto(turnoDoGrupo(x.g, usuarios))}` }))))
      : [h("li", { texto: "Nenhum grupo encontrado." })]));
  }
  $("#form-busca-grupos").addEventListener("submit", (ev) => ev.preventDefault());
  campo.addEventListener("input", desenhar);
  const soMeus = ativarSoMeus(eu, () => desenhar());
  desenhar();
};

/* ===== Novo / editar grupo ===== */
paginas["grupo-form"] = async () => {
  const { eu, grupos, projetos, usuarios, todos } = await dadosVisiveis();
  const idGrupo = parametro("id");
  // Líder do grupo: só estagiários aprovados que eu enxergo
  const candidatos = usuarios
    .filter(u => u.papel === "colaborador" && u.status === "ativo")
    .sort((a, b) => a.nome.localeCompare(b.nome));
  preencherSelect($("#grp-lider"), candidatos.map(u => [u.id, u.nome]));
  // Projeto do grupo: só os meus projetos que ainda NÃO têm grupo (ou o deste grupo)
  const livres = projetos
    .filter(p => !p.grupoId || p.grupoId === idGrupo)
    .sort((a, b) => b.codigo - a.codigo);
  preencherSelect($("#grp-projeto"), livres.map(p => [p.id, `#${p.codigo} · ${p.nome}`]));

  const grupo = grupos.find(g => g.id === idGrupo);
  if (idGrupo && !grupo) {
    semAcesso("#titulo-form", "Este grupo não é de um projeto seu.");
    return;
  }
  if (grupo) {
    definirTexto("#titulo-form", `Editar ${grupo.nome}`);
    definirTexto("#btn-salvar", "Salvar alterações");
    $("#grp-id").value = grupo.id;
    $("#grp-nome").value = grupo.nome;
    $("#grp-lider").value = grupo.liderId || "";
    $("#grp-projeto").value = grupo.projetoId || "";
    $("#grp-capacidade").value = grupo.capacidade || 4;
  } else if (parametro("projeto")) {
    // Veio da aba Equipe de um projeto sem grupo: já deixa o projeto escolhido
    $("#grp-projeto").value = parametro("projeto");
  }

  $("#form-grupo").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!ev.target.reportValidity()) return;
    const f = Object.fromEntries(new FormData(ev.target));
    const dados = {
      nome: f.nome.trim(),
      liderId: f.lider,
      capacidade: Number(f.capacidade),
    };
    if (grupo && ocupacaoDo(grupo, todos) > dados.capacidade) {
      aviso("A capacidade não pode ser menor que o número de integrantes.");
      return;
    }
    if (!grupo) { dados.criadoPor = eu.id; dados.projetoId = ""; }
    const id = await comBotaoOcupado($("#btn-salvar"), async () => {
      const id = await Banco.salvar("grupos", dados, grupo?.id);
      const atual = grupo || { id, ...dados };
      if (!grupo) todos.grupos.push(atual);
      // O líder entra no grupo (e sai do grupo/projeto em que estava)
      const lider = todos.usuarios.find(u => u.id === dados.liderId);
      if (lider && lider.grupoId !== id) {
        const mudou = mudancasAoEntrarNoGrupo(lider, atual);
        const grupoAntes = lider.grupoId;
        await Banco.salvar("usuarios", mudou, lider.id);
        Object.assign(lider, mudou);
        await soltarLideranca(lider, grupoAntes, todos);
      }
      // Liga ao projeto escolhido (todos os integrantes vão junto)
      await ligarGrupoAoProjeto(atual, f.projeto || "", todos);
      await Banco.registrar(`${grupo ? "Editou" : "Criou"} o ${dados.nome}`);
      return id;
    });
    location.href = `grupo-detalhe.html?id=${id}`;
  });
};

/* ===== Detalhe do grupo (organograma) ===== */
paginas["grupo-detalhe"] = async () => {
  const { eu, grupos, projetos, tarefas, usuarios, todos } = await dadosVisiveis();
  const pedido = parametro("id");
  const grupo = pedido ? grupos.find(g => g.id === pedido) : grupos[0];
  ativarAbas();
  if (pedido && !grupo) {
    semAcesso("#grp-nome", "Você não faz parte deste grupo.");
    return;
  }
  if (!grupo) { definirTexto("#grp-nome", "Nenhum grupo para mostrar"); return; }

  const projeto = projetos.find(p => p.id === grupo.projetoId);
  const lider = usuarios.find(u => u.id === grupo.liderId);
  document.title = `${grupo.nome} · PlatPlus +`;
  $("#link-editar").href = `grupo-form.html?id=${grupo.id}`;
  definirTexto("#grp-trilha", grupo.nome);
  definirTexto("#grp-nome", grupo.nome);
  $("#grp-status").replaceWith(Object.assign(selo(statusDoGrupo(grupo, projetos, tarefas)), { id: "grp-status" }));
  $("#grp-projeto").replaceChildren(projeto ? h("a", { href: `projeto-detalhe.html?id=${projeto.id}`, texto: `#${projeto.codigo} · ${projeto.nome}` }) : "Sem projeto");
  definirTexto("#grp-gestor", projeto?.responsavel || "A definir");
  definirTexto("#grp-lider", lider?.nome || "A definir");
  definirTexto("#grp-turno", turnoTexto(turnoDoGrupo(grupo, todos.usuarios)));
  definirTexto("#org-legenda", `Organograma do ${grupo.nome}`);
  definirTexto("#org-gestor", `${projeto?.responsavel || "Gestor a definir"} · Gestor PMO`);
  definirTexto("#org-lider", `${lider?.nome || "Líder a definir"} · Líder do grupo`);

  const doProjeto = projeto ? tarefasDo(projeto, tarefas) : [];
  definirTexto("#grp-entregues", doProjeto.filter(t => t.etapa === "concluido").length);
  definirTexto("#grp-atrasadas", doProjeto.filter(atrasada).length);
  const sprint = projeto ? sprintAtual(projeto) : null;
  if (sprint) {
    const daSprint = doProjeto.filter(t => Number(t.sprint) === sprint.numero);
    const pct = daSprint.length ? Math.round(100 * daSprint.filter(t => t.etapa === "concluido").length / daSprint.length) : 0;
    definirTexto("#grp-sprint-texto", `Sprint ${sprint.numero} do projeto #${projeto.codigo} · ${dataBR(sprint.inicio)} a ${dataBR(sprint.fim)}`);
    $("#grp-sprint-progresso").value = pct;
    definirTexto("#grp-sprint-percentual", `${pct}% das tarefas da sprint concluídas.`);
  }

  const podeEditar = ["coordenador", "gestor"].includes(papelEfetivo(eu));

  function pessoaItem(u) {
    const li = h("li", { draggable: podeEditar ? "true" : false, "data-id": u.id, tabindex: podeEditar ? 0 : false }, u.nome);
    // Integrante do grupo: botão × para remover (fica no projeto, sem grupo)
    if (podeEditar && u.grupoId === grupo.id) {
      li.append(h("button", { type: "button", class: "remover-integrante",
        "aria-label": `Remover ${u.nome} do grupo`, title: "Remover do grupo", texto: "×",
        onclick: () => mover(u.id, $("#lista-sem-grupo")) }));
    }
    // Teclado: Enter move a pessoa para a outra lista
    if (podeEditar) li.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") mover(u.id, u.grupoId === grupo.id ? $("#lista-sem-grupo") : $("#org-membros"));
    });
    return li;
  }

  function desenharEquipe() {
    const membros = usuarios.filter(u => u.grupoId === grupo.id && u.id !== grupo.liderId);
    const qtd = usuarios.filter(u => u.grupoId === grupo.id).length;
    $("#org-membros").replaceChildren(...membros.map(pessoaItem));
    // "Sem grupo": estagiários aprovados e sem grupo. O Gestor só vê os
    // aprovados para o projeto deste grupo; o Mentor vê todos.
    const souCoordenador = papelEfetivo(eu) === "coordenador";
    const semGrupo = usuarios.filter(u =>
      !u.grupoId && u.papel === "colaborador" && u.status === "ativo" &&
      (souCoordenador || (projeto && idsDoUsuario(u).includes(projeto.id))));
    $("#lista-sem-grupo").replaceChildren(...semGrupo.map(pessoaItem));
    // Inserir: estagiários aprovados que eu enxergo e não estão neste grupo
    const base = souCoordenador ? todos.usuarios : usuarios;
    const fora = base.filter(u => u.papel === "colaborador" && u.status === "ativo" && u.grupoId !== grupo.id)
      .sort((a, b) => a.nome.localeCompare(b.nome));
    const nomeGrupo = id => todos.grupos.find(g => g.id === id)?.nome;
    preencherSelect($("#add-integrante"), fora.map(u =>
      [u.id, u.grupoId ? `${u.nome} (sai do ${nomeGrupo(u.grupoId) || "grupo atual"})` : u.nome]));
    $("#grp-meter").max = grupo.capacidade;
    $("#grp-meter").value = qtd;
    definirTexto("#grp-capacidade", `${qtd} de ${grupo.capacidade} integrantes`);
  }

  async function mover(id, zona) {
    const u = todos.usuarios.find(x => x.id === id);
    if (!u) return;
    if (!usuarios.includes(u)) usuarios.push(u);
    if (u.id === grupo.liderId) { aviso("Para trocar o líder, use Editar."); return; }
    const entrando = zona.dataset.destino === "grupo";
    if (entrando && u.grupoId === grupo.id) return;
    if (!entrando && !u.grupoId) return;
    if (entrando && usuarios.filter(x => x.grupoId === grupo.id).length >= grupo.capacidade) {
      aviso(`O ${grupo.nome} já está na capacidade máxima.`); return;
    }
    // Entrar no grupo = ir junto para o projeto do grupo (e sair do anterior).
    // Sair do grupo = continua no projeto, só que sem grupo.
    const mudou = entrando ? mudancasAoEntrarNoGrupo(u, grupo) : { grupoId: "" };
    const grupoAntes = u.grupoId;
    Object.assign(u, mudou);
    desenharEquipe();
    try {
      await Banco.salvar("usuarios", mudou, u.id);
      await soltarLideranca(u, grupoAntes, todos);
      await Banco.registrar(`${entrando ? "Alocou" : "Removeu"} ${u.nome} ${entrando ? "no" : "do"} ${grupo.nome}`);
      if (entrando) await Banco.notificar("alocacao", `${u.nome} entrou no ${grupo.nome}`, `grupo-detalhe.html?id=${grupo.id}`, grupo.projetoId);
      aviso(entrando ? `${u.nome} entrou no ${grupo.nome}.` : `${u.nome} saiu do ${grupo.nome} (continua no projeto).`);
    } catch (e) { aviso(e.message); }
  }

  $("#form-add-integrante").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if ($("#add-integrante").value) mover($("#add-integrante").value, $("#org-membros"));
  });

  // Destituir: apaga o grupo. Integrantes ficam no projeto, sem grupo.
  $("#btn-destituir").addEventListener("click", async () => {
    if (!podeEditar) return;
    if (!confirm(`Destituir o ${grupo.nome}? Os integrantes continuam no projeto, sem grupo.`)) return;
    try {
      for (const u of todos.usuarios.filter(x => x.grupoId === grupo.id)) {
        await Banco.salvar("usuarios", { grupoId: "" }, u.id);
      }
      if (projeto && projeto.grupoId === grupo.id) {
        await Banco.salvar("projetos", { grupoId: "" }, projeto.id);
      }
      await Banco.remover("grupos", grupo.id);
      await Banco.registrar(`Destituiu o ${grupo.nome}`);
      location.href = "grupos.html";
    } catch (e) { aviso(e.message); }
  });

  if (podeEditar) ativarArrastar($(".area-alocacao"), mover);
  desenharEquipe();
};

/* ===== Pessoas (lista) ===== */
/* ===== Cadastro de setores (layout 2 da tela Cadastros) =====
   Todos veem a lista; só Mentor e Líder de PMO (acesso total) cadastram,
   renomeiam e excluem. */
async function iniciarSetores(eu) {
  const podeGerirSetores = papelEfetivo(eu) === "coordenador";
  $("#dica-setores").hidden = podeGerirSetores;
  let setores = await Banco.listar("setores").catch(() => []);
  const projetosVistos = await Banco.listar("projetos").catch(() => []);
  const emUso = id => projetosVistos.filter(p => p.setor === id).length;
  const nomeRepetido = (nome, id) =>
    setores.some(st => st.id !== id && st.nome.toLowerCase() === nome.toLowerCase());

  function desenharSetores() {
    setores.sort((a, b) => a.nome.localeCompare(b.nome));
    $("#tabela-setores").replaceChildren(...(setores.length ? setores.map(linhaSetor)
      : [h("tr", {}, h("td", { colspan: podeGerirSetores ? 3 : 2, class: "vazio", texto: "Nenhum setor cadastrado." }))]));
  }

  // Uma linha: nome, quantos projetos usam e os botões Renomear / Excluir
  function linhaSetor(st) {
    const celulaNome = h("td", { texto: st.nome });
    const renomear = h("button", { type: "button", class: "btn btn-secundario btn-pequeno", texto: "Renomear" });
    renomear.addEventListener("click", () => editarSetor(st, celulaNome));
    const excluir = h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Excluir" });
    excluir.addEventListener("click", () => excluirSetor(st));
    return h("tr", {}, celulaNome, h("td", { texto: emUso(st.id) }),
      podeGerirSetores ? h("td", {}, h("div", { class: "celula-linha" }, renomear, excluir)) : null);
  }

  // Renomear: o nome vira um campo, com Salvar e Cancelar
  function editarSetor(st, celula) {
    const campo = h("input", { type: "text", value: st.nome, maxlength: 60, "aria-label": `Novo nome de ${st.nome}` });
    const salvar = h("button", { type: "button", class: "btn btn-primario btn-pequeno", texto: "Salvar" });
    const cancelar = h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Cancelar" });
    cancelar.addEventListener("click", desenharSetores);
    salvar.addEventListener("click", async () => {
      const nome = campo.value.trim();
      if (!nome) { aviso("Digite o nome do setor."); return; }
      if (nomeRepetido(nome, st.id)) { aviso("Já existe um setor com este nome."); return; }
      try {
        await Banco.salvar("setores", { nome }, st.id);
        await Banco.registrar(`Renomeou o setor ${st.nome} para ${nome}`);
        st.nome = nome;
        desenharSetores();
        aviso("Setor renomeado.");
      } catch (e) { aviso(e.message); }
    });
    celula.replaceChildren(h("div", { class: "celula-linha" }, campo, salvar, cancelar));
    campo.focus();
  }

  async function excluirSetor(st) {
    if (emUso(st.id)) {
      aviso(`O setor ${st.nome} está em uso por ${emUso(st.id)} projeto(s). Troque o setor deles antes.`);
      return;
    }
    if (!confirm(`Excluir o setor ${st.nome}?`)) return;
    try {
      await Banco.remover("setores", st.id);
      await Banco.registrar(`Excluiu o setor ${st.nome}`);
      setores = setores.filter(x => x.id !== st.id);
      desenharSetores();
      aviso("Setor excluído.");
    } catch (e) { aviso(e.message); }
  }

  $("#form-setor").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const nome = $("#novo-setor").value.trim();
    if (!nome) return;
    if (nomeRepetido(nome)) { aviso("Já existe um setor com este nome."); return; }
    try {
      const id = await Banco.salvar("setores", { nome });
      await Banco.registrar(`Cadastrou o setor ${nome}`);
      setores.push({ id, nome });
      ev.target.reset();
      desenharSetores();
      aviso(`Setor ${nome} cadastrado.`);
    } catch (e) { aviso(e.message); }
  });

  desenharSetores();
}

paginas.pessoas = async () => {
  const { eu, usuarios, grupos, projetos, todos } = await dadosVisiveis();
  // Dois layouts na mesma tela: Cadastro de pessoas e Cadastro de setores
  ativarAbas();
  await iniciarSetores(eu);
  const souCoordenador = papelEfetivo(eu) === "coordenador";
  const souGestor = papelEfetivo(eu) === "gestor";
  const opcoesGrupo = grupos.map(g => [g.id, g.nome]);
  preencherSelect($("#filtro-grupo"), [...opcoesGrupo, ["sem", "Sem grupo"]]);

  // Cada situação tem uma cor de selo e um nome
  const SITUACAO = {
    ativo: ["status-em-dia", "Ativo"],
    pendente: ["status-atencao", "Pendente"],
    recusado: ["status-critico", "Recusado"],
  };

  // Aprovar, recusar, editar e excluir seguem a HIERARQUIA (possoGerirPapel):
  //  Estagiário ← Gestor PMO e acima · Gestor PMO ← Líder de PMO e Mentor
  //  Líder de PMO ← Mentor · Mentor ← Mentor
  // Pendente pode ser aprovado ou recusado; recusado ainda pode ser aprovado.
  function podeAprovar(u) {
    return u.status !== "ativo" && possoGerirPapel(eu, u.papel);
  }

  // Editar: quem está acima, ou a própria pessoa
  function podeEditar(u) {
    return u.id === eu.id || possoGerirPapel(eu, u.papel);
  }

  // Excluir: quem está acima (ninguém exclui a si mesmo)
  function podeExcluir(u) {
    return u.id !== eu.id && possoGerirPapel(eu, u.papel);
  }

  async function excluir(u) {
    if (!confirm(`Excluir ${u.nome} da plataforma? Isso não pode ser desfeito.`)) return;
    try {
      // Era líder de algum grupo? O grupo fica sem líder (escolha outro em Editar)
      for (const g of todos.grupos.filter(g => g.liderId === u.id)) {
        await Banco.salvar("grupos", { liderId: "" }, g.id);
      }
      await Banco.remover("usuarios", u.id);
      await Banco.registrar(`Excluiu ${u.nome} (${NOMES_PAPEL[u.papel] || ""})`);
      usuarios.splice(usuarios.indexOf(u), 1);
      desenhar();
      aviso(`${u.nome} foi excluído.`);
    } catch (e) { aviso(e.message); }
  }

  // Aprovar estagiário EXIGE um projeto já criado
  async function aprovar(u, projetoId) {
    const dados = { status: "ativo" };
    let texto = `${u.nome} aprovado como ${NOMES_PAPEL[u.papel]}.`;
    if (u.papel === "colaborador") {
      const projeto = projetos.find(p => p.id === projetoId);
      if (!projeto) {
        aviso("Escolha o projeto em que o estagiário vai entrar.");
        return;
      }
      dados.projetoIds = [projeto.id];
      // Projeto com grupo e com vaga? A pessoa entra no grupo também
      const grupo = todos.grupos.find(g => g.id === projeto.grupoId);
      if (grupo) {
        const membros = todos.usuarios.filter(x => x.grupoId === grupo.id);
        const ocupacao = membros.length;
        if (ocupacao < (grupo.capacidade || 4)) dados.grupoId = grupo.id;
      }
      const ondeEntrou = dados.grupoId ? ` (${grupo.nome})` : "";
      texto = `${u.nome} aprovado no projeto #${projeto.codigo}${ondeEntrou}.`;
      await Banco.notificar("alocacao", `${u.nome} entrou no projeto`,
        `projeto-detalhe.html?id=${projeto.id}`);
    }
    await Banco.salvar("usuarios", dados, u.id);
    await Banco.registrar(`Aprovou o cadastro de ${u.nome}`);
    Object.assign(u, dados);              // atualiza a lista na tela
    desenhar();
    aviso(texto);
  }

  async function recusar(u) {
    await Banco.salvar("usuarios", { status: "recusado" }, u.id);
    await Banco.registrar(`Recusou o cadastro de ${u.nome}`);
    u.status = "recusado";
    desenhar();
    aviso(`Cadastro de ${u.nome} recusado.`);
  }

  // Lista de projetos para escolher na aprovação
  function selectDeProjeto(u) {
    const ordem = projetos.slice().sort((a, b) => b.codigo - a.codigo);
    return h("select", {
        "aria-label": `Projeto de ${u.nome}`,
      },
      h("option", { value: "", texto: "Projeto..." }),
      ...ordem.map(p =>
        h("option", { value: p.id, texto: `#${p.codigo} · ${p.nome}` })));
  }

  // Coluna "Situação": selo + (se eu puder) projeto, Aprovar e Recusar
  // Tudo da célula numa LINHA só (.celula-linha): selo, projeto e botões
  function celulaSituacao(u) {
    const [classe, nome] = SITUACAO[u.status] || SITUACAO.pendente;
    const linha = h("div", { class: "celula-linha" },
      h("span", { class: `status ${classe}`, texto: nome }));
    if (podeAprovar(u)) {
      const escolha = u.papel === "colaborador" ? selectDeProjeto(u) : null;
      if (escolha) linha.append(escolha);
      linha.append(h("button", { type: "button", class: "btn btn-secundario btn-pequeno", texto: "Aprovar",
        onclick: () => aprovar(u, escolha?.value) }));
      // Recusar só faz sentido para quem ainda está pendente
      if (u.status === "pendente") {
        linha.append(h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Recusar",
          onclick: () => recusar(u) }));
      }
    }
    return h("td", {}, linha);
  }

  // Pendentes primeiro (0 vem antes de 1); depois, ordem alfabética
  const ordemSituacao = u => (u.status === "pendente" ? 0 : 1);

  function desenhar() {
    const termo = $("#busca-pessoa").value.toLowerCase();
    const papel = $("#filtro-papel").value, grupo = $("#filtro-grupo").value;
    const lista = usuarios
      .filter(u => !termo || `${u.nome} ${u.ra}`.toLowerCase().includes(termo))
      .filter(u => !papel || u.papel === papel)
      .filter(u => !grupo || (grupo === "sem" ? !u.grupoId : u.grupoId === grupo))
      .sort((a, b) => ordemSituacao(a) - ordemSituacao(b) ||
        a.nome.localeCompare(b.nome));

    const linha = u => h("tr", {},
      h("td", {}, h("a", { href: `pessoa-perfil.html?id=${u.id}`, texto: u.nome })),
      h("td", { texto: u.ra || "—" }),
      h("td", { texto: NOMES_PAPEL[u.papel] || "—" }),
      h("td", { texto: todos.grupos.find(g => g.id === u.grupoId)?.nome || "—" }),
      celulaSituacao(u),
      h("td", {}, h("div", { class: "celula-linha" },
        podeEditar(u)
          ? h("a", { class: "btn btn-secundario btn-pequeno", href: `pessoa-form.html?id=${u.id}`, texto: "Editar" })
          : h("a", { href: `pessoa-perfil.html?id=${u.id}`, texto: "Ver perfil" }),
        podeExcluir(u) ? h("button", { type: "button", class: "btn btn-contorno btn-pequeno", texto: "Excluir",
          onclick: () => excluir(u) }) : null)));
    const vazio = h("tr", {}, h("td", { colspan: 6, class: "vazio",
      texto: "Ninguém encontrado com esses filtros." }));
    const linhas = lista.length ? lista.map(linha) : [vazio];
    $("#tabela-pessoas").replaceChildren(...linhas);
  }
  $("form.filtros").addEventListener("submit", (ev) => ev.preventDefault());
  ["#busca-pessoa", "#filtro-papel", "#filtro-grupo"].forEach(sel =>
    $(sel).addEventListener("input", desenhar));
  desenhar();
};

/* ===== Cadastrar / editar integrante ===== */
paginas["pessoa-form"] = async () => {
  const { eu, grupos, projetos, usuarios, todos } = await dadosVisiveis();
  const meuPapel = papelEfetivo(eu);
  // Estagiário só chega aqui para editar o próprio perfil: Fechar/Cancelar voltam para Configurações
  if (meuPapel === "colaborador") {
    $$('main a[href="pessoas.html"]').forEach(a => { a.href = "configuracoes.html"; });
  }
  preencherSelect($("#pes-grupo"), grupos.map(g => [g.id, g.nome]));
  const setoresPessoa = await Banco.listar("setores").catch(() => []);
  preencherSelect($("#pes-area"), [["", "Selecione o setor"], ...setoresPessoa.filter(s => s.ativo !== false).map(s => [s.id, s.nome])], false);
  const ordem = projetos.slice().sort((a, b) => b.codigo - a.codigo);
  preencherSelect($("#pes-projeto"), ordem.map(p => [p.id, `#${p.codigo} · ${p.nome}`]));

  // Só aparecem habilitados os cargos que eu posso gerir:
  // Gestor PMO → Estagiário · Líder de PMO → Estagiário e Gestor PMO · Mentor → todos
  $$("#pes-papel option").forEach(o => {
    if (o.value && !possoGerirPapel(eu, o.value)) o.disabled = true;
  });

  const atualizarObrigatoriedadeSetorPessoa = () => { $("#pes-area").required = $("#pes-papel").value === "colaborador"; };
  $("#pes-papel").addEventListener("change", atualizarObrigatoriedadeSetorPessoa);
  const idParam = parametro("id") === "eu" ? eu.id : parametro("id");
  const pessoa = idParam ? usuarios.find(u => u.id === idParam) : null;
  if (idParam && !pessoa) {
    semAcesso("#titulo-form", "Você não pode editar esta pessoa.");
    return;
  }
  // Editar outra pessoa: só se o cargo dela está abaixo do meu (Mentor: todos)
  if (pessoa && pessoa.id !== eu.id && !possoGerirPapel(eu, pessoa.papel)) {
    semAcesso("#titulo-form", `Você não pode editar um ${NOMES_PAPEL[pessoa.papel] || "cargo"}.`);
    return;
  }
  // Estagiário só edita o próprio perfil
  if (meuPapel === "colaborador" && pessoa?.id !== eu.id) {
    semAcesso("#titulo-form", "Estagiário só pode editar o próprio perfil.");
    return;
  }
  definirTexto("#senha-padrao", PLASTPLUS_CONFIG.senhaPadrao);
  $("#bloco-senha").hidden = true;
  if (pessoa) {
    $("#bloco-senha").hidden = true;    // senha só se define ao cadastrar
    const titulo = pessoa.id === eu.id ? "Editar meu perfil" : `Editar ${pessoa.nome}`;
    definirTexto("#titulo-form", titulo);
    definirTexto("#btn-salvar", "Salvar alterações");
    $("#pes-id").value = pessoa.id;
    $("#pes-nome").value = pessoa.nome || "";
    $("#pes-ra").value = pessoa.ra || "";
    $("#pes-ra").readOnly = true;
    $("#pes-email").value = pessoa.email || "";
    $("#pes-area").value = pessoa.area || "";
    $("#pes-papel").value = pessoa.papel || "";
    atualizarObrigatoriedadeSetorPessoa();
    $("#pes-grupo").value = pessoa.grupoId || "";
    $("#pes-turno-inicio").value = pessoa.turnoInicio || "";
    $("#pes-turno-fim").value = pessoa.turnoFim || "";
    // Mostra o projeto dela que eu também enxergo
    const visivel = idsDoUsuario(pessoa).find(id => projetos.some(p => p.id === id));
    $("#pes-projeto").value = visivel || "";
    // Muda o cargo quem está acima (Gestor PMO não muda cargo; ninguém muda o próprio).
    // Ninguém muda o e-mail por aqui.
    if (pessoa.id === eu.id || meuPapel === "gestor") $("#pes-papel").disabled = true;
    $("#pes-email").readOnly = true;
  }
  atualizarObrigatoriedadeSetorPessoa();
  // Grupo escolhido = projeto do grupo (cada pessoa: 1 grupo em 1 projeto)
  $("#pes-grupo").addEventListener("change", () => {
    const g = todos.grupos.find(x => x.id === $("#pes-grupo").value);
    if (g?.projetoId) $("#pes-projeto").value = g.projetoId;
  });
  // Trocou de projeto? Se o grupo é de outro projeto, a pessoa sai dele
  $("#pes-projeto").addEventListener("change", () => {
    const g = todos.grupos.find(x => x.id === $("#pes-grupo").value);
    if (g && g.projetoId !== $("#pes-projeto").value) $("#pes-grupo").value = "";
  });
  // Estagiário não troca o próprio projeto nem o grupo
  if (meuPapel === "colaborador") {
    $("#pes-projeto").disabled = true;
    $("#pes-grupo").disabled = true;
  }

  $("#form-pessoa").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!ev.target.reportValidity()) return;
    const f = Object.fromEntries(new FormData(ev.target));
    const papel = $("#pes-papel").value;
    const dados = {
      nome: f.nome.trim(),
      ra: f.ra.trim(),
      email: f.email.trim().toLowerCase(),
      area: f.area || "",
      turnoInicio: f.turnoInicio || "",
      turnoFim: f.turnoFim || "",
    };
    if (papel === "colaborador" && !dados.area) { aviso("Selecione o setor do Estagiário."); $("#pes-area").focus(); return; }
    const erroTurno = erroDoTurno(papel, dados.turnoInicio, dados.turnoFim);
    if (erroTurno) { aviso(erroTurno); $("#pes-turno-inicio").focus(); return; }
    // Campo travado = não foi enviado = não mexe nele
    if (!$("#pes-papel").disabled) dados.papel = f.papel;
    if (!$("#pes-grupo").disabled) dados.grupoId = f.grupo || "";
    if (!$("#pes-projeto").disabled) {
      if (papel === "colaborador" && !f.projeto) {
        aviso("Estagiário precisa estar em um projeto.");
        $("#pes-projeto").focus();
        return;
      }
      // Um projeto só: o do grupo, se houver grupo; senão o escolhido
      const g = todos.grupos.find(x => x.id === dados.grupoId);
      dados.projetoIds = g?.projetoId ? [g.projetoId] : (f.projeto ? [f.projeto] : []);
    }
    // Entrou num grupo novo? Confere a vaga
    const gNovo = todos.grupos.find(x => x.id === dados.grupoId);
    if (gNovo && pessoa?.grupoId !== gNovo.id && ocupacaoDo(gNovo, todos, pessoa) >= (gNovo.capacidade || 4)) {
      aviso(`O ${gNovo.nome} já está na capacidade máxima.`);
      return;
    }
    const repetido = todos.usuarios.some(u => u.ra === dados.ra || u.email === dados.email);
    if (!pessoa && repetido) {
      aviso("Já existe alguém com este RA ou e-mail.");
      return;
    }
    let id;
    try {
      id = await comBotaoOcupado($("#btn-salvar"), async () => {
        // Pessoa NOVA: já nasce aprovada e com login (RA + senha digitada ou a
        // senha padrão). No primeiro acesso a plataforma obriga a trocar.
        const id = pessoa
          ? await Banco.salvar("usuarios", dados, pessoa.id)
          : await Banco.cadastrarPessoa(dados, $("#pes-senha").value);
        if (pessoa && "grupoId" in dados) {
          const grupoAntes = pessoa.grupoId;
          Object.assign(pessoa, dados);
          await soltarLideranca(pessoa, grupoAntes, todos);
        }
        await Banco.registrar(`${pessoa ? "Editou" : "Cadastrou"} ${dados.nome}`);
        return id;
      });
    } catch (e) { aviso(e.message); return; }
    if (!pessoa) {
      alert(`${dados.nome} foi cadastrado(a).\n\nO login e a senha ainda não estão integrados. A autenticação será habilitada em uma próxima etapa.`);
    }
    location.href = `pessoa-perfil.html?id=${id}`;
  });
};

/* ===== Perfil da pessoa ===== */
paginas["pessoa-perfil"] = async () => {
  const { eu, usuarios, grupos, projetos, tarefas } = await dadosVisiveis();
  const pedido = parametro("id");
  const pessoa = usuarios.find(u => u.id === (pedido || eu.id));
  if (!pessoa) {
    semAcesso("#pes-nome", "Esta pessoa não está no seu grupo nem nos seus projetos.");
    return;
  }
  const grupo = grupos.find(g => g.id === pessoa.grupoId);

  document.title = `${pessoa.nome} · PlatPlus +`;
  $("#link-editar").href = `pessoa-form.html?id=${pessoa.id}`;
  // Botão Editar: a própria pessoa ou quem está acima dela na hierarquia
  const possoEditarPerfil = pessoa.id === eu.id || possoGerirPapel(eu, pessoa.papel);
  if (!possoEditarPerfil) $("#link-editar").hidden = true;
  definirTexto("#pes-trilha", pessoa.nome);
  definirTexto("#pes-nome", pessoa.nome);
  const SITUACAO_PERFIL = { pendente: " (aguardando aprovação)", recusado: " (cadastro recusado)" };
  definirTexto("#pes-subtitulo", `${NOMES_PAPEL[pessoa.papel] || ""}${SITUACAO_PERFIL[pessoa.status] || ""}${grupo && grupo.liderId === pessoa.id ? ` · Líder do ${grupo.nome}` : ""}`);
  definirTexto("#pes-ra", pessoa.ra || "—");
  $("#pes-email").replaceChildren(pessoa.email ? h("a", { href: `mailto:${pessoa.email}`, texto: pessoa.email }) : "—");
  definirTexto("#pes-papel", NOMES_PAPEL[pessoa.papel] || "—");
  definirTexto("#pes-turno", turnoTexto(pessoa));
  definirTexto("#pes-area", pessoa.areaNome || NOMES_AREA[pessoa.area] || "—");
  definirTexto("#pes-titulo", pessoa.titulo || "—");
  $("#pes-grupo").replaceChildren(...(grupo
    ? [h("a", { href: `grupo-detalhe.html?id=${grupo.id}`, texto: grupo.nome }), " ", selo(statusDoGrupo(grupo, projetos, tarefas))]
    : ["Sem grupo."]));

  // Projetos: do grupo dela, onde é responsável, ou com tarefas no nome dela
  // A lista já vem filtrada: só aparecem projetos que EU também posso ver
  const seus = projetos.filter(p =>
    idsDoUsuario(pessoa).includes(p.id) ||
    (p.grupoId && p.grupoId === pessoa.grupoId) ||
    p.gestorId === pessoa.id ||
    tarefas.some(t => t.projetoId === p.id && t.responsavel === pessoa.nome));
  $("#pes-projetos").replaceChildren(...(seus.length ? seus.map(p => h("li", {},
    h("a", { href: `projeto-detalhe.html?id=${p.id}`, texto: `#${p.codigo} · ${p.nome}` }), " ", selo(statusDo(p, tarefas))))
    : [h("li", { texto: "Nenhum projeto." })]));
};

/* ===== Notificações ===== */
paginas.notificacoes = async () => {
  const { notificacoes } = await dadosVisiveis();         // só as minhas
  notificacoes.sort((a, b) => b.data.localeCompare(a.data));
  let filtro = parametro("aba") === "prazos" ? "prazo" : "todas";

  function atualizarContador() {
    const n = notificacoes.filter(x => !x.lida).length;
    const c = $("#contador-alertas");
    if (c) { c.textContent = n; c.toggleAttribute("data-zero", n === 0); }
  }

  async function marcarLida(n) {
    if (n.lida) return;
    n.lida = true;
    await Banco.salvar("notificacoes", { lida: true }, n.id).catch(() => {});
  }

  function desenhar() {
    const lista = notificacoes.filter(n => filtro === "todas" || n.tipo === filtro || (filtro === "prazo" && n.tipo === "critico"));
    $("#lista-notificacoes").replaceChildren(...(lista.length ? lista.map(n => h("li", { class: `notificacao${n.lida ? "" : " nao-lida"}`, "data-tipo": n.tipo },
      h("span", { class: `tipo tipo-${n.tipo}`, texto: NOMES_TIPO[n.tipo] || n.tipo }),
      h("span", { class: "texto-notificacao" },
        h("a", { href: n.link || "#", texto: n.mensagem, onclick: () => marcarLida(n) }),
        n.autor ? h("small", { class: "autor-notificacao", texto: ` · por ${n.autor}` }) : ""),
      h("time", { datetime: n.data, texto: tempoRelativo(n.data) }),
      h("span", { class: "marcador-lida", texto: "Não lida" })))
      : [h("li", { class: "notificacao", texto: "Nenhuma notificação aqui." })]));
    atualizarContador();
  }

  const escolher = ativarBotoesFiltro($(".abas-filtro"), (f) => { filtro = f; desenhar(); });
  $("#btn-marcar-lidas").addEventListener("click", async () => {
    await Promise.all(notificacoes.filter(n => !n.lida).map(marcarLida));
    desenhar();
    aviso("Todas as notificações foram marcadas como lidas.");
  });
  if (filtro !== "todas") escolher(filtro); else desenhar();
};

/* ===== Configurações ===== */
paginas.configuracoes = async () => {
  const eu = await Banco.usuarioAtual();
  definirTexto("#perfil-nome", eu.nome);
  definirTexto("#perfil-ra", eu.ra || "—");
  definirTexto("#perfil-email", eu.email || "—");
  definirTexto("#perfil-titulo", eu.titulo || "—");
  definirTexto("#perfil-papel", (NOMES_PAPEL[eu.papel] || "—") + (eu.status === "pendente" ? " (aguardando aprovação)" : ""));
  $("#btn-editar-perfil").addEventListener("click", () => { location.href = "pessoa-form.html?id=eu"; });

  // A autenticação está deliberadamente desativada nesta etapa.
  const primeiroAcesso = false;
  $("#form-senha").hidden = true;
  $("#aviso-primeiro-acesso").hidden = false;
  $("#aviso-primeiro-acesso").textContent = "Autenticação e troca de senha serão integradas em uma próxima etapa. Não utilize esta versão em produção.";
  /*
  // Primeiro acesso: destaca a troca de senha e leva a pessoa até ela
  const primeiroAcesso = eu.trocarSenha || Banco.recuperando;
  if (primeiroAcesso) {
    $("#aviso-primeiro-acesso").hidden = false;
    $("#form-senha").scrollIntoView({ block: "center" });
    // Veio pelo link do e-mail? Não sabe a senha antiga: o campo some
    if (Banco.recuperando) {
      $("#bloco-senha-atual").hidden = true;
      $("#senha-atual").required = false;
    }
    $(Banco.recuperando ? "#senha-nova" : "#senha-atual").focus();
  }
  */

  // Aparência: tema e visualização (salvos neste navegador)
  const tema = localStorage.getItem(CHAVE_TEMA) || "claro";
  const visao = localStorage.getItem(CHAVE_VISAO) || "lista";
  $$("input[name=tema]").forEach(r => {
    r.checked = r.value === tema;
    r.addEventListener("change", () => { localStorage.setItem(CHAVE_TEMA, r.value); aplicarTema(); aviso("Tema atualizado."); });
  });
  $$("input[name=visao]").forEach(r => {
    r.checked = r.value === visao;
    r.addEventListener("change", () => { localStorage.setItem(CHAVE_VISAO, r.value); aviso("Visualização padrão atualizada."); });
  });

  // Segurança: alterar senha
  const nova = $("#senha-nova"), confirma = $("#senha-nova2");
  const conferir = () => confirma.setCustomValidity(confirma.value && confirma.value !== nova.value ? "As senhas não são iguais." : "");
  nova.addEventListener("input", conferir); confirma.addEventListener("input", conferir);
  $("#form-senha").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    conferir();
    if (!ev.target.reportValidity()) return;
    const msg = $("#msg-senha");
    try {
      await comBotaoOcupado($("button[type=submit]", ev.target), () => Banco.alterarSenha($("#senha-atual").value, nova.value));
      await Banco.registrar("Alterou a própria senha");
      msg.className = "mensagem mensagem-sucesso"; msg.textContent = "Senha alterada."; msg.hidden = false;
      ev.target.reset();
      // Era o primeiro acesso? Agora a plataforma está liberada
      if (primeiroAcesso) setTimeout(() => { location.href = "dashboard.html"; }, 1200);
    } catch (e) { msg.className = "mensagem mensagem-erro"; msg.textContent = e.message; msg.hidden = false; }
  });

  // Sair
  $("#btn-sair").addEventListener("click", async (ev) => {
    ev.preventDefault();
    await Banco.registrar("Saiu da plataforma");
    await Banco.sair();
    location.href = "index.html";
  });

  // Auditoria (o data-papel já esconde a seção de quem não é Mentor)
  if (papelEfetivo(eu) === "coordenador") {
    const registros = (await Banco.listar("auditoria")).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 50);
    $("#tabela-auditoria").replaceChildren(...registros.map(r => h("tr", {},
      h("td", { texto: r.usuario }),
      h("td", {}, h("time", { datetime: r.data, texto: new Date(r.data).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) })),
      h("td", { texto: r.acao }))));

    // Botão para (re)carregar os dados de exemplo
    const botao = h("button", { type: "button", class: "btn btn-secundario", texto: "Carregar dados de exemplo" });
    botao.addEventListener("click", async () => {
      if (!confirm("Isto apaga os dados deste navegador e volta aos exemplos. Continuar?")) return;
      await comBotaoOcupado(botao, () => Banco.carregarExemplos());
      location.reload();
    });
    // No Supabase não há dados de exemplo (cada pessoa precisa de login de verdade)
    botao.hidden = true;
    $("#auditoria").append(h("p", { class: "dica" }, `Banco atual: API Java + PostgreSQL. Tarefas, notificações e auditoria ainda ficam somente neste navegador. `), botao);
  }
};

/* ---------- 6. INÍCIO ---------- */
const PAGINAS_PUBLICAS = ["index", "cadastro", "recuperar-senha"];
const PAGINAS_SEM_COLABORADOR = ["pessoas", "pessoa-form"];

document.addEventListener("DOMContentLoaded", async () => {
  const pagina = document.body.dataset.pagina || "";
  try {
    await Banco.iniciar();
    if (!PAGINAS_PUBLICAS.includes(pagina)) {
      // Tela interna: só entra quem está logado
      const usuario = await Banco.usuarioAtual();
      if (!usuario) { location.href = "index.html"; return; }
      // Ainda não aprovado (ou recusado): não pode usar a plataforma
      if (usuario.status !== "ativo") {
        await Banco.sair();
        location.href = "index.html?aguardando=1";
        return;
      }
      // Primeiro acesso com a senha padrão (ou link de recuperação):
      // só libera a plataforma depois de trocar a senha
      if ((usuario.trocarSenha || Banco.recuperando) && pagina !== "configuracoes") {
        location.href = "configuracoes.html?primeiro=1";
        return;
      }
      aplicarPermissoes(usuario);
      await montarMoldura(usuario);
      // Estagiário não vê a aba Cadastros (nem pelo endereço direto)
      // (exceção: pessoa-form.html?id=eu, que é "Editar meu perfil" em Configurações)
      const meuPerfil = pagina === "pessoa-form" && ["eu", usuario.id].includes(parametro("id"));
      if (PAGINAS_SEM_COLABORADOR.includes(pagina) && papelEfetivo(usuario) === "colaborador" && !meuPerfil) {
        semAcesso("h1", "A aba Cadastros é só do Gestor PMO, do Mentor e do Líder de PMO.");
        return;
      }
    }
    if (paginas[pagina]) await paginas[pagina]();
  } catch (e) {
    console.error(e);
    aviso("Erro: " + e.message);
  }
});
