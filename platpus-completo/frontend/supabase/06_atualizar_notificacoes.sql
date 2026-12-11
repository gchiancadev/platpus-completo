-- ============================================================================
-- PlatPlus + · 06_atualizar_notificacoes.sql
-- SÓ para bancos criados ANTES desta versão (quem roda 01 e 02 agora já
-- ganha tudo isto). Pode rodar mais de uma vez sem problema.
--
-- O que muda:
--   • Notificações ganham projeto_id (de qual projeto é) e autor (quem fez).
--   • Novos tipos: 'sprint' (datas alteradas) e 'kanban' (movimentos/tarefas).
--   • Mentor, Líder de PMO e Gestor PMO veem todas; Estagiário só as do
--     projeto dele.
-- ============================================================================

alter table public.notificacoes
  add column if not exists projeto_id uuid references public.projetos (id) on delete cascade,
  add column if not exists autor text;

alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check
  check (tipo in ('prazo', 'critico', 'alocacao', 'arquivo', 'sprint', 'kanban'));

create index if not exists notificacoes_projeto_id_idx on public.notificacoes (projeto_id);

-- Preenche projeto_id dos avisos antigos a partir do link
update public.notificacoes n set projeto_id = p.id
  from public.projetos p
 where n.projeto_id is null
   and n.link like 'projeto-detalhe.html?id=' || p.id::text || '%';

update public.notificacoes n set projeto_id = g.projeto_id
  from public.grupos g
 where n.projeto_id is null and g.projeto_id is not null
   and n.link like 'grupo-detalhe.html?id=' || g.id::text || '%';

-- Regra de quem vê
create or replace function public.posso_ver_notificacao(p_projeto uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.e_coordenador() or public.e_gestor()
    or (public.meu_papel() = 'colaborador' and p_projeto is not null
        and public.posso_ver_projeto(p_projeto))
$$;

drop policy if exists "notificacoes: ver" on public.notificacoes;
create policy "notificacoes: ver" on public.notificacoes for select
  using (public.posso_ver_notificacao(projeto_id));

drop policy if exists "notificacoes: marcar lida" on public.notificacoes;
create policy "notificacoes: marcar lida" on public.notificacoes for update
  using (public.posso_ver_notificacao(projeto_id));
