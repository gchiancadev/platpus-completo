/* ==========================================================================
   PlatPlus + · dados-exemplo.js — DADOS DE DEMONSTRAÇÃO

   Usados quando o Supabase ainda não foi configurado, e também pelo botão
   "Carregar dados de exemplo" (Configurações → Auditoria, só Mentor).
   As datas são calculadas a partir de HOJE, para os status (Em dia, Atenção,
   Crítico...) sempre fazerem sentido quando vocês abrirem a página.

   Senha de todos os usuários de exemplo: plastplus

   Quem vê o quê (regra de acesso):
   • Rita e Sérgio (Mentores de Projetos) veem tudo e aprovam qualquer cargo.
   • Helena e Marcos (Líderes de PMO) veem tudo; aprovam Gestores PMO e Estagiários.
     Helena é Líder de PMO de #1798, #1795 e #1810; Marcos de #1802 e #1780.
   • Carla (Gestora PMO) é responsável por #1798, #1795 e #1810 → só vê esses.
   • Eduardo (Gestor PMO) é responsável por #1802 e #1780 → só vê esses.
   • Ana (Estagiária, Grupo A) vê só o #1798 e as pessoas do Grupo A.
   • PENDENTES: Otávio (Gestor PMO: Líder ou Mentor aprova), Paula (Estagiária:
     Gestor PMO ou acima aprova) e Renata (Líder de PMO: só Mentor aprova).
   ========================================================================== */

const DadosExemplo = (() => {
  // Data de hoje + n dias, no formato "AAAA-MM-DD"
  function dia(n) {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return d.toISOString().slice(0, 10);
  }
  // Data e hora de agora - n horas, no formato ISO
  function horasAtras(n) {
    return new Date(Date.now() - n * 3600 * 1000).toISOString();
  }

  function gerar() {
    const usuarios = [
      { id: "u1", nome: "Rita Moura", ra: "100001", email: "rita.moura@eniac.edu.br", papel: "coordenador", area: "", titulo: "Bússola do PMO", grupoId: "", projetoIds: [], status: "ativo", senhaDemo: "plastplus" },
      { id: "u2", nome: "Carla Dias", ra: "100200", email: "carla.dias@eniac.edu.br", papel: "gestor", area: "", titulo: "Guardiã do Escopo", grupoId: "", projetoIds: [], status: "ativo", senhaDemo: "plastplus" },
      { id: "u3", nome: "Eduardo Faria", ra: "100310", email: "eduardo.faria@eniac.edu.br", papel: "gestor", area: "", titulo: "", grupoId: "", projetoIds: [], status: "ativo", senhaDemo: "plastplus" },
      { id: "u4", nome: "Ana Beatriz", ra: "202601", email: "ana.beatriz@eniac.edu.br", papel: "colaborador", area: "frontend", titulo: "Guardiã dos Prazos", turnoInicio: "08:00", turnoFim: "14:00", grupoId: "g1", projetoIds: ["p1"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u5", nome: "Gabriel Hora", ra: "202602", email: "gabriel.hora@eniac.edu.br", papel: "colaborador", area: "backend", titulo: "", turnoInicio: "09:00", turnoFim: "15:00", grupoId: "g1", projetoIds: ["p1"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u6", nome: "Ester Fontes", ra: "202603", email: "ester.fontes@eniac.edu.br", papel: "colaborador", area: "design", titulo: "", turnoInicio: "08:00", turnoFim: "14:00", grupoId: "g1", projetoIds: ["p1"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u7", nome: "Igor Santos", ra: "202604", email: "igor.santos@eniac.edu.br", papel: "colaborador", area: "banco-de-dados", titulo: "", turnoInicio: "10:00", turnoFim: "16:00", grupoId: "g1", projetoIds: ["p1"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u8", nome: "Daniel Costa", ra: "202605", email: "daniel.costa@eniac.edu.br", papel: "colaborador", area: "backend", titulo: "", turnoInicio: "13:00", turnoFim: "19:00", grupoId: "g2", projetoIds: ["p2"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u9", nome: "Lucas Prado", ra: "202606", email: "lucas.prado@eniac.edu.br", papel: "colaborador", area: "frontend", titulo: "", turnoInicio: "14:00", turnoFim: "20:00", grupoId: "g2", projetoIds: ["p2"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u10", nome: "Bruna Lima", ra: "202607", email: "bruna.lima@eniac.edu.br", papel: "colaborador", area: "design", titulo: "", turnoInicio: "18:00", turnoFim: "22:00", grupoId: "g3", projetoIds: ["p3"], status: "ativo", senhaDemo: "plastplus" },
      { id: "u11", nome: "Mariana Reis", ra: "202608", email: "mariana.reis@eniac.edu.br", papel: "colaborador", area: "", titulo: "", turnoInicio: "08:00", turnoFim: "14:00", grupoId: "", projetoIds: ["p1"], status: "ativo", senhaDemo: "plastplus" },
      // Líderes de PMO: veem todos os projetos e grupos; aprovam Estagiários e Gestores PMO
      { id: "u14", nome: "Helena Prado", ra: "100050", email: "helena.prado@eniac.edu.br", papel: "gestor_geral", area: "", titulo: "Gestão do Departamento", grupoId: "", projetoIds: [], status: "ativo", senhaDemo: "plastplus" },
      { id: "u15", nome: "Marcos Vieira", ra: "100060", email: "marcos.vieira@eniac.edu.br", papel: "gestor_geral", area: "", titulo: "", grupoId: "", projetoIds: [], status: "ativo", senhaDemo: "plastplus" },
      // Segundo Mentor de Projetos (Mentor aprova Mentor)
      { id: "u16", nome: "Sérgio Alves", ra: "100002", email: "sergio.alves@eniac.edu.br", papel: "coordenador", area: "", titulo: "", grupoId: "", projetoIds: [], status: "ativo", senhaDemo: "plastplus" },
      // Líder de PMO que pediu acesso: só um Mentor aprova
      { id: "u17", nome: "Renata Cruz", ra: "100070", email: "renata.cruz@eniac.edu.br", papel: "gestor_geral", area: "", titulo: "", grupoId: "", projetoIds: [], status: "pendente", senhaDemo: "plastplus" },
      { id: "u12", nome: "Otávio Nunes", ra: "202609", email: "otavio.nunes@eniac.edu.br", papel: "gestor", area: "", titulo: "", grupoId: "", projetoIds: [], status: "pendente", senhaDemo: "plastplus" },
      // Colaboradora que pediu acesso e espera um Gestor PMO aprová-la em um projeto
      { id: "u13", nome: "Paula Souza", ra: "202610", email: "paula.souza@eniac.edu.br", papel: "colaborador", area: "frontend", titulo: "", turnoInicio: "13:00", turnoFim: "19:00", grupoId: "", projetoIds: [], status: "pendente", senhaDemo: "plastplus" },
    ];

    const grupos = [
      { id: "g1", nome: "Grupo A", projetoId: "p1", liderId: "u4", capacidade: 8 },
      { id: "g2", nome: "Grupo B", projetoId: "p2", liderId: "u8", capacidade: 8 },
      { id: "g3", nome: "Grupo C", projetoId: "p3", liderId: "u10", capacidade: 8 },
      { id: "g4", nome: "Grupo D", projetoId: "", liderId: "", capacidade: 8, criadoPor: "u3" },
    ];

    const sprints = (inicio) => [
      { numero: 1, inicio: dia(inicio), fim: dia(inicio + 13) },
      { numero: 2, inicio: dia(inicio + 14), fim: dia(inicio + 27) },
      { numero: 3, inicio: dia(inicio + 28), fim: dia(inicio + 41) },
      { numero: 4, inicio: dia(inicio + 42), fim: dia(inicio + 55) },
    ];

    const projetos = [
      { id: "p1", codigo: 1798, nome: "Painel de Estágios", setor: "estagio", inicio: dia(-30), prazo: dia(25), liderPmoId: "u14", mentorId: "u1", gestorId: "u2", responsavel: "Carla Dias", grupoId: "g1", descricao: "Painel único para acompanhar vagas, contratos e relatórios de estágio.", sprints: sprints(-30), pastaDrive: "https://drive.google.com/drive/folders/EXEMPLO-projeto-1798",
        // Links de exemplo (não abrem nada de verdade): cada um na sua sprint
        arquivos: [
          { nome: "Escopo do painel", url: "https://drive.google.com/file/d/EXEMPLO-escopo/view", sprint: 1, por: "Carla Dias", data: dia(-30) },
          { nome: "Wireframes das telas", url: "https://drive.google.com/file/d/EXEMPLO-wireframes/view", sprint: 2, por: "Gabriel Hora", data: dia(-14) },
          { nome: "Folha de estilos (rascunho)", url: "https://docs.google.com/document/d/EXEMPLO-estilos/edit", sprint: 3, por: "Ana Beatriz", data: dia(-1) },
        ] },
      { id: "p2", codigo: 1802, nome: "Agenda de Entrevistas", setor: "pmo", inicio: dia(-20), prazo: dia(5), liderPmoId: "u15", mentorId: "u1", gestorId: "u3", responsavel: "Eduardo Faria", grupoId: "g2", descricao: "Agendamento das entrevistas de seleção com as empresas parceiras.", sprints: sprints(-20), arquivos: [] },
      { id: "p3", codigo: 1795, nome: "Relatório de Horas", setor: "secretaria", inicio: dia(-45), prazo: dia(-3), liderPmoId: "u14", mentorId: "u16", gestorId: "u2", responsavel: "Carla Dias", grupoId: "g3", descricao: "Controle das horas de estágio cumpridas por aluno.", sprints: sprints(-45), arquivos: [] },
      { id: "p4", codigo: 1780, nome: "Portal do Aluno", setor: "ti", inicio: dia(-90), prazo: dia(-20), liderPmoId: "u15", mentorId: "u16", gestorId: "u3", responsavel: "Eduardo Faria", grupoId: "", descricao: "Primeira versão do portal com documentos do estágio.", sprints: sprints(-90), arquivos: [] },
      { id: "p5", codigo: 1810, nome: "Mural de Vagas", setor: "estagio", inicio: dia(20), prazo: dia(80), liderPmoId: "u14", mentorId: "u1", gestorId: "u2", responsavel: "Carla Dias", grupoId: "", descricao: "Mural público com as vagas abertas.", sprints: sprints(20), arquivos: [] },
    ];

    let n = 0;
    const t = (projetoId, titulo, responsavel, prazo, prioridade, etapa, sprint) =>
      ({ id: "t" + (++n), projetoId, titulo, responsavel, prazo: dia(prazo), prioridade, etapa, sprint });

    // Etapas do Kanban: a-fazer → iniciado → pendente-aprovacao → concluido
    const tarefas = [
      t("p1", "Levantar requisitos com o PMO", "Carla Dias", -20, "alta", "concluido", 1),
      t("p1", "Protótipo no Figma", "Ester Fontes", -16, "media", "concluido", 1),
      t("p1", "Estrutura HTML das telas", "Ana Beatriz", -6, "alta", "concluido", 2),
      t("p1", "Folha de estilos", "Ana Beatriz", 4, "media", "pendente-aprovacao", 2),
      t("p1", "Conexão com o Supabase", "Igor Santos", 6, "alta", "iniciado", 2),
      t("p1", "Tela de Kanban", "Gabriel Hora", 12, "media", "a-fazer", 3),
      t("p1", "Exportar relatórios", "Gabriel Hora", 20, "baixa", "a-fazer", 3),
      t("p1", "Testes com usuários", "Ester Fontes", 24, "baixa", "a-fazer", 4),
      t("p2", "Lista de empresas parceiras", "Daniel Costa", -10, "media", "concluido", 1),
      t("p2", "Calendário de horários", "Lucas Prado", 2, "alta", "pendente-aprovacao", 2),
      t("p2", "Confirmação por e-mail", "Daniel Costa", 4, "alta", "a-fazer", 2),
      t("p2", "Tela de reagendamento", "Lucas Prado", 5, "media", "a-fazer", 2),
      t("p3", "Planilha modelo de horas", "Bruna Lima", -30, "media", "concluido", 1),
      t("p3", "Importar dados antigos", "Bruna Lima", -8, "alta", "iniciado", 2),
      t("p3", "Validação da supervisão", "Carla Dias", -4, "alta", "a-fazer", 3),
      t("p4", "Página de documentos", "Eduardo Faria", -60, "media", "concluido", 1),
      t("p4", "Login do aluno", "Eduardo Faria", -40, "alta", "concluido", 2),
      t("p4", "Publicação", "Eduardo Faria", -22, "alta", "concluido", 3),
    ];

    const notificacoes = [
      // projetoId diz de qual projeto é o aviso: o Estagiário só vê os do projeto dele
      { id: "n1", tipo: "prazo", mensagem: "Projeto #1802 vence em 5 dias", link: "projeto-detalhe.html?id=p2", projetoId: "p2", autor: "Sistema", data: horasAtras(1), lida: false },
      { id: "n2", tipo: "critico", mensagem: "Projeto #1795 passou a Crítico", link: "projeto-detalhe.html?id=p3", projetoId: "p3", autor: "Sistema", data: horasAtras(3), lida: false },
      { id: "n3", tipo: "alocacao", mensagem: "Daniel Costa entrou no Grupo B", link: "grupo-detalhe.html?id=g2", projetoId: "p2", autor: "Eduardo Faria", data: horasAtras(26), lida: true },
      { id: "n5", tipo: "alocacao", mensagem: "Paula Souza pediu acesso como estagiário", link: "pessoas.html", projetoId: "", autor: "Paula Souza", data: horasAtras(0.5), lida: false },
      { id: "n4", tipo: "arquivo", mensagem: "Novo arquivo \"Wireframes das telas\" na Sprint 2 do projeto #1798", link: "projeto-detalhe.html?id=p1#arquivos", projetoId: "p1", autor: "Gabriel Hora", data: horasAtras(30), lida: true },
      { id: "n6", tipo: "sprint", mensagem: "Datas das sprints do projeto #1798 foram atualizadas", link: "projeto-detalhe.html?id=p1#sprints", projetoId: "p1", autor: "Carla Dias", data: horasAtras(5), lida: false },
      { id: "n7", tipo: "kanban", mensagem: "\"Folha de estilos\" aguarda aprovação (#1798)", link: "projeto-detalhe.html?id=p1#kanban", projetoId: "p1", autor: "Ana Beatriz", data: horasAtras(2), lida: false },
      { id: "n8", tipo: "kanban", mensagem: "\"Calendário de horários\" aguarda aprovação (#1802)", link: "projeto-detalhe.html?id=p2#kanban", projetoId: "p2", autor: "Daniel Costa", data: horasAtras(4), lida: false },
    ];

    const auditoria = [
      { id: "a1", usuario: "Carla Dias", data: horasAtras(2), acao: "Entrou na plataforma" },
      { id: "a2", usuario: "Eduardo Faria", data: horasAtras(20), acao: "Editou o projeto #1802" },
      { id: "a3", usuario: "Rita Moura", data: horasAtras(40), acao: "Aprovou o cadastro de Carla Dias" },
    ];

    // Setores: cadastrados em Cadastros → Cadastro de setores (Mentor e Líder de PMO)
    const setores = [
      { id: "estagio", nome: "Estágio" },
      { id: "pmo", nome: "PMO" },
      { id: "ti", nome: "Tecnologia" },
      { id: "secretaria", nome: "Secretaria" },
    ];

    return { usuarios, grupos, projetos, tarefas, notificacoes, auditoria, setores };
  }

  return { gerar };
})();
