-- ============================================================================
-- PlatPlus + · 07_atualizar_arquivos.sql
-- SÓ para bancos criados ANTES desta versão. Pode rodar mais de uma vez.
--
-- O que muda:
--   • A aba Arquivos deixou de enviar arquivos: agora guarda LINKS do Google
--     Drive, separados por sprint (dentro da coluna arquivos, que já existe).
--   • Nova coluna pasta_drive: o link da pasta do projeto no Drive.
--   • O "balde" de anexos (antigo 03_arquivos.sql) não é mais usado. Se você
--     já tinha criado, pode deixar como está.
-- ============================================================================

alter table public.projetos add column if not exists pasta_drive text;

-- Mensagem do bloqueio do Estagiário (só pode mexer na lista de arquivos)
create or replace function public.proteger_projetos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.e_coordenador() or public.e_gestor() then
    return new;
  end if;
  if (to_jsonb(new) - 'arquivos') <> (to_jsonb(old) - 'arquivos') then
    raise exception 'O Estagiário só pode adicionar links de arquivos ao projeto.';
  end if;
  return new;
end $$;
