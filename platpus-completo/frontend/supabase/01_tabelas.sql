-- ============================================================================
-- PlatPlus + · 01_tabelas.sql — CRIAÇÃO DAS TABELAS
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.
-- Ordem dos arquivos: 01_tabelas.sql → 02_seguranca.sql
--
-- Convenções:
--   • nomes em português, minúsculos e com_sublinhado (o banco.js traduz
--     para camelCase: projeto_ids ↔ projetoIds);
--   • toda tabela tem "id uuid" (identificador único gerado automaticamente);
--   • check (...) = o banco recusa valores fora da lista.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- USUÁRIOS: o perfil de cada pessoa. O id é o MESMO do login (auth.users):
-- apagou o login, o perfil some junto (on delete cascade).
-- ---------------------------------------------------------------------------
create table public.usuarios (
  id            uuid primary key references auth.users (id) on delete cascade,
  nome          text not null,
  ra            text not null unique,                 -- login por RA
  email         text not null unique,
  papel         text not null default 'colaborador'
                -- Os 4 cargos (as chaves antigas foram mantidas):
                --   coordenador  = Mentor de Projetos (nível 4)
                --   gestor_geral = Líder de PMO       (nível 3)
                --   gestor       = Gestor PMO         (nível 2)
                --   colaborador  = Estagiário         (nível 1)
                check (papel in ('coordenador', 'gestor_geral', 'gestor', 'colaborador')),
  area          text,
  titulo        text,
  -- Turno da pessoa ("08:00" a "14:00"). O turno do GRUPO é calculado:
  -- a entrada mais cedo e a saída mais tarde dos integrantes.
  turno_inicio  text check (turno_inicio ~ '^[0-2][0-9]:[0-5][0-9]$'),
  turno_fim     text check (turno_fim ~ '^[0-2][0-9]:[0-5][0-9]$'),
  grupo_id      uuid,                                 -- no máximo 1 grupo
  projeto_ids   uuid[] not null default '{}',         -- colaborador: 1 projeto
  status        text not null default 'pendente'
                check (status in ('ativo', 'pendente', 'recusado')),
  trocar_senha  boolean not null default false,       -- obriga trocar no 1º acesso
  criado_em     timestamptz not null default now(),
  constraint usuarios_turno_check check (turno_fim > turno_inicio)  -- saída depois da entrada
);

-- ---------------------------------------------------------------------------
-- SETORES: cadastrados pelo Mentor e pelo Líder de PMO
-- (Cadastros → Cadastro de setores). Viram as opções do campo "Setor" do projeto.
-- ---------------------------------------------------------------------------
create table public.setores (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null unique,
  criado_em  timestamptz not null default now()
);

-- Setores iniciais (dá para renomear ou excluir pela plataforma)
insert into public.setores (nome) values
  ('Estágio'), ('PMO'), ('Tecnologia'), ('Secretaria');

-- ---------------------------------------------------------------------------
-- GRUPOS: cada grupo fica em no máximo 1 projeto
-- ---------------------------------------------------------------------------
create table public.grupos (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  projeto_id  uuid,
  lider_id    uuid references public.usuarios (id) on delete set null,
  capacidade  integer not null default 8 check (capacidade between 1 and 12),
  criado_por  uuid references public.usuarios (id) on delete set null,
  criado_em   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- PROJETOS: sprints e arquivos ficam em JSON (listas pequenas)
--   sprints  = [{ "numero": 1, "inicio": "2026-12-01", "fim": "2026-12-14" }, ...]
--   arquivos = LINKS do Google Drive, separados por sprint (o arquivo em si fica no Drive):
--              [{ "nome": "...", "url": "https://drive.google.com/...", "sprint": 2, "por": "...", "data": "..." }, ...]
--   pasta_drive = link da pasta do projeto no Drive
-- ---------------------------------------------------------------------------
create table public.projetos (
  id           uuid primary key default gen_random_uuid(),
  codigo       integer not null unique,               -- o número #1811
  nome         text not null,
  setor        uuid references public.setores (id) on delete restrict,  -- não exclui setor em uso
  inicio       date,
  prazo        date,
  gestor_id    uuid references public.usuarios (id) on delete set null,  -- Gestor PMO responsável
  lider_pmo_id uuid references public.usuarios (id) on delete set null,  -- Líder de PMO do projeto
  mentor_id    uuid references public.usuarios (id) on delete set null,  -- Mentor de Projetos do projeto
  responsavel  text,                                  -- nome do líder (para exibir)
  grupo_id     uuid references public.grupos (id) on delete set null,
  descricao    text,
  pasta_drive  text,                                  -- pasta do projeto no Google Drive
  sprints      jsonb not null default '[]',
  arquivos     jsonb not null default '[]',
  criado_por   uuid references public.usuarios (id) on delete set null,
  criado_em    timestamptz not null default now()
);

-- Ligações que dependem de tabelas criadas depois
alter table public.grupos
  add constraint grupos_projeto_fk foreign key (projeto_id)
  references public.projetos (id) on delete set null;
alter table public.usuarios
  add constraint usuarios_grupo_fk foreign key (grupo_id)
  references public.grupos (id) on delete set null;

-- Regra de ouro: 1 grupo por projeto e 1 projeto por grupo
-- (unique permite vários "vazios", então grupo sem projeto continua valendo)
alter table public.grupos   add constraint grupos_um_projeto unique (projeto_id);
alter table public.projetos add constraint projetos_um_grupo unique (grupo_id);

-- ---------------------------------------------------------------------------
-- TAREFAS (cartões do Kanban). Apagou o projeto, apaga as tarefas.
-- ---------------------------------------------------------------------------
create table public.tarefas (
  id           uuid primary key default gen_random_uuid(),
  projeto_id   uuid not null references public.projetos (id) on delete cascade,
  titulo       text not null,
  responsavel  text,
  prazo        date,
  prioridade   text not null default 'media'
               check (prioridade in ('baixa', 'media', 'alta')),
  -- Kanban: a-fazer → iniciado → pendente-aprovacao → concluido
  -- (só Gestor PMO, Mentor ou Líder de PMO colocam em concluido)
  etapa        text not null default 'a-fazer'
               check (etapa in ('a-fazer', 'iniciado', 'pendente-aprovacao', 'concluido')),
  sprint       integer not null default 1,
  criado_em    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- NOTIFICAÇÕES (o sino) e AUDITORIA (quem fez o quê)
-- ---------------------------------------------------------------------------
create table public.notificacoes (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null default 'alocacao'
            check (tipo in ('prazo', 'critico', 'alocacao', 'arquivo', 'sprint', 'kanban')),
  mensagem  text not null,
  link      text,
  -- De qual projeto é o aviso (vazio = aviso geral, ex.: pedido de acesso).
  -- O Estagiário só vê avisos dos projetos dele.
  projeto_id uuid references public.projetos (id) on delete cascade,
  autor     text,                         -- nome de quem fez a ação
  data      timestamptz not null default now(),
  lida      boolean not null default false
);

create table public.auditoria (
  id       uuid primary key default gen_random_uuid(),
  usuario  text,
  acao     text not null,
  data     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Índices: deixam as buscas mais rápidas nas colunas mais consultadas
-- ---------------------------------------------------------------------------
create index on public.usuarios (grupo_id);
create index on public.usuarios using gin (projeto_ids);
create index on public.projetos (gestor_id);
create index on public.projetos (setor);
create index on public.tarefas (projeto_id);
create index on public.auditoria (data desc);
create index on public.notificacoes (data desc);
create index on public.notificacoes (projeto_id);
