-- ============================================================================
-- PlatPlus + · 05_atualizar_kanban.sql — SÓ PARA QUEM JÁ TINHA O BANCO CRIADO
-- Kanban novo: A fazer → Iniciado → Pendente de aprovação → Concluído.
-- Banco criado do zero com os arquivos 01 a 03 novos? NÃO precisa rodar este.
-- ============================================================================

-- 1. Tira a regra antiga das etapas
alter table public.tarefas drop constraint if exists tarefas_etapa_check;

-- 2. Converte as tarefas: Backlog → A fazer, Em andamento → Iniciado
update public.tarefas set etapa = 'a-fazer'  where etapa = 'backlog';
update public.tarefas set etapa = 'iniciado' where etapa = 'em-andamento';

-- 3. Regra nova das etapas e o novo padrão
alter table public.tarefas
  add constraint tarefas_etapa_check
  check (etapa in ('a-fazer', 'iniciado', 'pendente-aprovacao', 'concluido'));
alter table public.tarefas alter column etapa set default 'a-fazer';

-- 4. Estagiário não conclui: só leva até "pendente-aprovacao"
create or replace function public.proteger_tarefas()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.e_coordenador() or public.e_gestor() then
    return new;
  end if;
  if (to_jsonb(new) - 'etapa') <> (to_jsonb(old) - 'etapa') then
    raise exception 'O Estagiário só pode mover a tarefa no Kanban.';
  end if;
  if new.etapa = 'concluido' or old.etapa = 'concluido' then
    raise exception 'Só o Gestor PMO (ou Mentor/Líder de PMO) conclui tarefas. Leve para Pendente de aprovação.';
  end if;
  return new;
end $$;
