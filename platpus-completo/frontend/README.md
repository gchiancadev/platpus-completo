# PlatPlus + — Torre de controle de projetos e equipes do PMO (ENIAC)

Plataforma para acompanhar projetos, grupos, pessoas e prazos do Departamento de Estágio e PMO.
Feita com HTML, CSS e JavaScript puros, com banco de dados no **Supabase** (PostgreSQL).

---

## 1. Como abrir

- **Jeito mais simples:** dê dois cliques no `index.html`. Funciona sem servidor.
- **Recomendado para desenvolver:** no VS Code, clique com o botão direito em `index.html` → **Open with Live Server**.

Enquanto o Supabase não estiver configurado, o site roda em **modo demonstração**:
os dados ficam salvos só no seu navegador e já vêm exemplos prontos.

| Usuário de exemplo | RA | Cargo | Senha |
|---|---|---|---|
| Rita Moura | 100001 | Mentor de Projetos | plastplus |
| Sérgio Alves | 100002 | Mentor de Projetos | plastplus |
| Helena Prado | 100050 | Líder de PMO | plastplus |
| Marcos Vieira | 100060 | Líder de PMO | plastplus |
| Carla Dias | 100200 | Gestor PMO | plastplus |
| Eduardo Faria | 100310 | Gestor PMO | plastplus |
| Ana Beatriz | 202601 | Estagiário | plastplus |
| Paula Souza | 202610 | Estagiário **pendente** (não entra até ser aprovada) | plastplus |

Também dá para entrar com o e-mail (ex.: `rita.moura@eniac.edu.br`).

### Os 4 cargos e quem vê o quê
> As chaves no banco são as antigas (não precisou mudar dados): `coordenador` = **Mentor de Projetos**,
> `gestor_geral` = **Líder de PMO**, `gestor` = **Gestor PMO**, `colaborador` = **Estagiário**.

| Cargo | Quem aprova o cadastro | Enxerga | Pode fazer |
|---|---|---|---|
| **Mentor de Projetos** | outro **Mentor** (o 1º do sistema entra direto) | **Todos** os projetos e grupos, com o filtro **"Só os que sou Mentor"** | Tudo: aprovar/cadastrar/editar qualquer cargo, criar projetos e grupos, auditoria |
| **Líder de PMO** | só um **Mentor** | **Todos** os projetos e grupos, com o filtro **"Só os que sou Líder de PMO"** | Criar projetos e grupos; aprovar/cadastrar/editar **Gestores PMO** e **Estagiários** |
| **Gestor PMO** | **Líder de PMO** ou **Mentor** | Só os projetos em que é o **responsável**, os grupos deles e as pessoas ligadas | Criar projetos (fica responsável automaticamente) e grupos; aprovar/cadastrar/editar **Estagiários** |
| **Estagiário** | **Gestor PMO** ou acima, **já dentro de um projeto** | Só o seu projeto e as pessoas do **seu grupo**. **Não vê a aba Cadastros** | Mover tarefas até Pendente de aprovação, colar links de arquivos, editar o próprio perfil |

Regra geral: **só quem está acima aprova, cadastra, edita e exclui** um cargo (Mentor aprova Mentor).
No JavaScript é a função `possoGerirPapel`; no banco, `posso_gerir_papel`.

Como funciona a aprovação: em **Cadastros**, os pendentes aparecem primeiro. Para um
Estagiário, escolha o **projeto** na lista ao lado e clique em **Aprovar** (se o projeto já tem
grupo e ainda cabe gente, a pessoa entra no grupo também). Ou clique em **Recusar**.

No exemplo: Carla é responsável por #1798, #1795 e #1810; Eduardo por #1802 e #1780; Ana só vê o #1798.
Helena é Líder de PMO de #1798, #1795 e #1810; Marcos de #1802 e #1780. Renata (100070) é uma Líder de
PMO pendente: só a Rita ou o Sérgio (Mentores) conseguem aprovar.

### Cadastro de projeto
- Só **Gestor PMO e acima** criam projetos (e grupos).
- O formulário pede o **Gestor PMO responsável**, o **Líder de PMO** e o **Mentor de Projetos**.
  Quem cria sendo Gestor PMO **fica responsável automaticamente** (o campo vem travado).
- O formulário **não escolhe mais pessoas**: a equipe entra pelo **grupo**. Crie o projeto, depois crie
  o grupo (Grupos → + Novo grupo) escolhendo o projeto — os integrantes vão junto.

### Turno
- Cada pessoa tem o seu **turno** (entrada e saída), no cadastro da pessoa e no "Criar acesso".
  É **obrigatório para Estagiário**.
- O **grupo não pede turno**: o turno do grupo é calculado — vai da **entrada mais cedo** à **saída mais
  tarde** entre os integrantes. Ele aparece no grupo, na lista de grupos e nos detalhes do projeto.

### Grupos e equipes (regra de ouro)
- Cada **grupo** fica em no máximo **1 projeto**, e cada projeto tem no máximo 1 grupo.
- Cada **estagiário** fica em no máximo **1 grupo** e **1 projeto**; quem está num grupo está no projeto desse grupo.
- O **Gestor PMO** pode liderar vários projetos (e, por eles, vários grupos).
- Ligar um grupo a um projeto (no formulário do grupo ou do projeto) leva todos os integrantes junto.
- Na aba **Equipe** do projeto, a equipe aparece em **árvore**: projeto → Gestor PMO → grupo (líder e
  integrantes) → pessoas do projeto ainda sem grupo. Mudou o grupo, a árvore já mostra.
- Em **Grupos → abrir um grupo**: inserir integrante, remover (×), arrastar, e **Destituir grupo**
  (apaga o grupo; as pessoas ficam no projeto, sem grupo, e dá para criar outro grupo).
- Em **Pessoas**: **Excluir** (quem está acima exclui; ninguém exclui a si mesmo). No Supabase,
  o login da pessoa é apagado junto (função `excluir_usuario`).

### Cadastrar pessoas com senha (Pessoas → + Cadastrar)
- Quem é cadastrado por um Líder de PMO ou Mentor **já nasce aprovado e com login**.
- O campo **Senha de acesso** é opcional: em branco, vale a **senha padrão** `PlatPlus`
  (mude em `js/config.js` → `senhaPadrao`).
- A pessoa entra com a **matrícula (RA)** e essa senha. No **primeiro acesso** a plataforma leva
  direto para Configurações e só libera o resto depois que ela cria uma senha própria.

### Tela Cadastros (antiga Pessoas)
- No menu, **Pessoas** passou a se chamar **Cadastros**. No topo da tela, dois botões trocam o layout:
  **Cadastro de pessoas** (a lista, aprovações, editar, excluir e **+ Cadastrar pessoa**) e
  **Cadastro de setores**.
- **Setores:** todos veem a lista, mas só o **Mentor** e o **Líder de PMO** cadastram, renomeiam e
  excluem. Setor em uso por algum projeto não pode ser excluído: troque o setor desses projetos antes.
- No formulário de projeto, a lista **Setor** mostra os setores cadastrados, com um link para
  **Cadastros → Cadastro de setores**.

### Kanban com aprovação
- Quatro colunas: **A fazer → Iniciado → Pendente de aprovação → Concluído**.
- O **Estagiário** move as próprias tarefas até **Pendente de aprovação** (não consegue concluir nem
  reabrir uma tarefa concluída). Ao entregar, quem aprova recebe um alerta.
- O **Gestor PMO** (no projeto que lidera), o **Mentor** e o **Líder de PMO** aprovam: botão **Aprovar**
  (vai para Concluído) ou **Devolver** (volta para Iniciado), no próprio cartão ou no Dashboard,
  no quadro **Aguardando sua aprovação**.
- Progresso e status do projeto só contam tarefas **aprovadas** (Concluído).
- Banco já criado antes desta mudança? Rode `supabase/05_atualizar_kanban.sql` (converte Backlog em
  A fazer e Em andamento em Iniciado).

### Arquivos: links do Drive por sprint
- A aba **Arquivos** do projeto tem **uma seção por sprint** (4 sprints = 4 seções; se mudar as sprints na
  aba Sprints, as seções acompanham). A sprint atual já abre sozinha.
- A plataforma **não guarda arquivos**. Cada pessoa coloca o arquivo na **pasta do projeto no Google Drive**,
  copia o link (Compartilhar → Copiar link) e cola na sprint certa, com um nome.
- A **pasta do Drive** do projeto é informada em **Editar projeto** (campo "Pasta do projeto no Google Drive").
- Só links `https://` são aceitos. Remove um link quem o colocou, ou o Mentor/Líder de PMO/Gestor PMO líder.
- Links antigos sem sprint vão para a sprint da data em que foram registrados.

### Cadastros: só Gestor PMO e acima
- O **Estagiário não vê a aba Cadastros**: o item some do menu e, se ele abrir o endereço direto
  (`pessoas.html` ou `pessoa-form.html`), aparece "Acesso restrito". Ele continua vendo o perfil dos
  colegas pela aba Equipe do projeto.

### Notificações: quem vê o quê
- **Mentor, Líder de PMO e Gestor PMO** veem **todas** as notificações.
- **Estagiário** vê só o que aconteceu **no projeto dele**: datas de sprint alteradas pelos superiores
  e o que os integrantes fizeram (links de arquivos, movimentos e tarefas novas no Kanban, entradas na equipe,
  mudança de status). Pedidos de acesso e avisos gerais ele não vê.
- Cada aviso guarda **de qual projeto é** (`projetoId`) e **quem fez** (`autor`, mostrado como
  "por Fulano"). Novos filtros na tela: **Sprints** e **Kanban**.
- No Supabase a regra também está no banco (policy `notificacoes: ver`). Banco já criado antes?
  Rode `supabase/06_atualizar_notificacoes.sql`.

### Projetos: sprints e equipe
- **Visão geral** recalcula sozinha a cada tarefa criada ou movida no Kanban: total de tarefas por
  coluna, progresso e a saúde da sprint atual. Ao criar uma tarefa, escolha a **Sprint** dela.
- **Sprints**: ao criar um projeto, o sistema gera sprints de 2 semanas do início até a entrega.
  Mentor, Líder de PMO e o Gestor PMO responsável editam as datas (e adicionam sprints) na aba Sprints → **Salvar datas**.
- **Equipe** = estagiários com o projeto em `projetoIds` + quem está no grupo do projeto.
  - O cadastro do projeto **não escolhe pessoas**: a equipe entra pelo **grupo** ligado ao projeto.
  - Na aba **Equipe**, Mentor, Líder de PMO e o Gestor PMO responsável **adicionam**, **movem** para outro projeto,
    **põem no grupo** e **removem** pessoas (quem é removido fica sem projeto e sem grupo).
  - Quem entra num projeto que tem grupo com vaga entra no grupo também (e sai do grupo antigo).

---

## 2. Ligar o banco de dados (Supabase) — rodar 2 arquivos e colar 2 chaves

Os códigos de criação das tabelas já estão prontos na pasta **`supabase/`**.

### Passo 1 · Criar o projeto
1. Acesse <https://supabase.com> e entre (pode ser com a conta do GitHub).
2. **New project** → nome `plastplus`, crie uma **senha do banco** (guarde-a) e escolha a região
   **South America (São Paulo)**. Espere o projeto ficar pronto (1 a 2 minutos).

### Passo 2 · Criar as tabelas e a segurança
No menu do projeto, abra **SQL Editor → New query**. Para cada arquivo abaixo, **nesta ordem**:
abra o arquivo no VS Code, copie tudo, cole no editor e clique em **Run** (deve aparecer "Success").

| Ordem | Arquivo | O que faz |
|---|---|---|
| 1 | `supabase/01_tabelas.sql` | Cria as 7 tabelas (usuarios, setores, projetos, grupos, tarefas, notificacoes, auditoria) e os setores iniciais |
| 2 | `supabase/02_seguranca.sql` | Liga o RLS (quem vê e mexe em quê), o cadastro automático do perfil e as funções do login por RA, do número do projeto e da exclusão |
| — | `supabase/05_atualizar_kanban.sql` | Só para quem já tinha o banco criado antes do Kanban com aprovação |
| — | `supabase/06_atualizar_notificacoes.sql` | Só para quem já tinha o banco criado antes das notificações por projeto |
| — | `supabase/07_atualizar_arquivos.sql` | Só para quem já tinha o banco criado antes dos arquivos por sprint (cria a coluna `pasta_drive`) |
| — | `supabase/08_atualizar_cargos.sql` | Só para quem já tinha o banco criado antes dos 4 cargos (hierarquia de aprovação, Líder de PMO e Mentor no projeto, turno das pessoas) |
| — | `supabase/04_conferir.sql` | Consultas de apoio (conferir, aprovar "na mão", recomeçar). Rode só o trecho que precisar |

Confira em **Table Editor**: as 7 tabelas aparecem com o cadeado **RLS enabled**.

### Passo 3 · Ajustar o login
**Authentication → Sign In / Providers → Email**:
- **Enable Email provider**: ligado.
- **Confirm email**: **desligado** (assim quem é cadastrado já entra com a senha padrão).
- **Minimum password length**: 8.

Em **Authentication → URL Configuration**, coloque em **Site URL** o endereço onde o site vai ficar
(ex.: `http://127.0.0.1:5500` no Live Server) e adicione o mesmo em **Redirect URLs**
(é para onde o link de "Esqueci minha senha" leva).

### Passo 4 · Colar as chaves
Em **Project Settings → API** (ou no botão **Connect**), copie a **Project URL** e a chave
**anon public** e cole em `js/config.js`:

```js
supabase: {
  url: "https://abcdefghijk.supabase.co",
  chaveAnonima: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....",
},
```

> A chave **anon** pode ficar no site: ela só diz **qual** projeto usar, e quem protege os dados são as
> regras RLS do passo 2. **Nunca** coloque a chave **service_role** no site: ela passa por cima de tudo.

### Passo 5 · Primeiro acesso
1. Abra o site. O aviso "Modo demonstração" deve ter sumido do login.
2. Clique em **Criar acesso** e cadastre-se como **Mentor**: o primeiro Mentor já entra
   aprovado (o banco confere isso sozinho).
3. Cadastre as outras pessoas em **Pessoas → + Cadastrar** (com a senha padrão) ou peça que usem
   **Criar acesso** e aprove em Pessoas.

Deu erro? Abra o console do navegador (F12). Mensagens como "permissão" quase sempre são o
`02_seguranca.sql` que não foi rodado, ou a pessoa que ainda está pendente.

---

## 3. Estrutura das pastas

```
plastplus/
├── index.html              Login
├── cadastro.html           Criar acesso
├── recuperar-senha.html    Recuperar senha
├── modelo.html             Moldura comum (molde para novas telas)
├── dashboard.html          Dashboard
├── projetos.html           Lista de projetos (Lista e Ícones)
├── projeto-form.html       Novo / editar projeto
├── projeto-detalhe.html    Detalhe do projeto + Kanban
├── grupos.html             Lista de grupos
├── grupo-form.html         Novo / editar grupo
├── grupo-detalhe.html      Detalhe do grupo (organograma e alocação)
├── pessoas.html            Cadastros: pessoas (aprovar, editar, excluir) e setores
├── pessoa-form.html        Cadastrar / editar integrante
├── pessoa-perfil.html      Perfil da pessoa
├── notificacoes.html       Notificações
├── configuracoes.html      Perfil, tema, senha e auditoria
├── css/base-e-acesso.css   Visual das páginas da Pessoa 1
├── css/projetos.css        Visual das páginas da Pessoa 2
├── css/equipes-e-pessoas.css  Visual das páginas da Pessoa 3
├── js/config.js            ⭐ CHAVES DO SUPABASE e senha padrão (só aqui vocês mexem)
├── js/dados-exemplo.js     Dados do modo demonstração
├── js/banco.js             Conexão com o banco (Supabase ou navegador)
├── js/script.js            Comportamento das telas
├── img/                    Logo e foto (troquem a foto provisória)
└── supabase/               ⭐ SQL para criar o banco (rodar no SQL Editor, em ordem)
    ├── 01_tabelas.sql      Tabelas, ligações e índices
    ├── 02_seguranca.sql    RLS, gatilhos e funções
    ├── 04_conferir.sql     Consultas de apoio
    └── 05 a 08_atualizar_*.sql  Só para bancos criados antes de cada mudança
```

### Como o JavaScript está dividido
- **config.js** → só as chaves.
- **banco.js** → a única parte que fala com o banco. Tem funções como `Banco.listar("projetos")`,
  `Banco.salvar("tarefas", dados, id)`, `Banco.entrar(ra, senha)`. Por dentro, escolhe sozinho entre
  Supabase e modo demonstração. Também traduz os nomes: no JavaScript `projetoIds`, no banco
  `projeto_ids`.
- **script.js** → as telas. Cada `<body>` tem `data-pagina="..."` e existe uma função com o mesmo nome
  (ex.: `paginas.dashboard`).

### Tabelas no Supabase
| Tabela | Colunas principais |
|---|---|
| `usuarios` | id (= id do login), nome, ra (único), email (único), papel, area, titulo, grupo_id, projeto_ids[], status (ativo, pendente, recusado), trocar_senha |
| `setores` | nome (único). Cadastrados em Cadastros → Cadastro de setores (Mentor e Líder de PMO) |
| `projetos` | codigo (único), nome, setor (id do setor), inicio, prazo, gestor_id (líder), responsavel, grupo_id (único), descricao, pasta_drive, sprints (JSON), arquivos (JSON com links do Drive), criado_por |
| `grupos` | nome, projeto_id (único), lider_id, capacidade (1 a 12), criado_por |
| `tarefas` | projeto_id, titulo, responsavel, prazo, prioridade, etapa, sprint |
| `notificacoes` | tipo, mensagem, link, data, lida |
| `auditoria` | usuario, acao, data |

Os `unique` em `projetos.grupo_id` e `grupos.projeto_id` garantem no próprio banco a regra
"1 grupo por projeto".

O **status** dos projetos (Em dia, Atenção, Crítico, Não iniciado, Concluído) e o **progresso**
não são digitados: são calculados a partir das tarefas e do prazo, em `script.js` (`statusDo`).

---

## 4. Limitações conhecidas (para a próxima fase)
- Agora o banco já isola a **leitura** e a **gravação** por papel (RLS do `02_seguranca.sql`).
- Esconder botões por papel (`data-papel`) é só visual; a proteção de verdade são as regras RLS.
- O login por RA usa a função `email_do_ra`, que devolve o e-mail de um RA para quem perguntar.
  Para dados reais, troquem por login só com e-mail ou por uma Edge Function.
- Os arquivos ficam no **Google Drive**: quem pode abrir cada um é definido no compartilhamento do Drive,
  não na plataforma. Confiram se a pasta do projeto está compartilhada só com a equipe certa.
- As regras foram testadas num PostgreSQL local imitando o Supabase; testem também no projeto real
  com cada papel antes de usar com dados de verdade.
- Em modo demonstração, os dados ficam no navegador: outra pessoa não vê o que você criou.
