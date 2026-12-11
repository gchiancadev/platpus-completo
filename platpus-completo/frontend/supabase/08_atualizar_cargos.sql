-- ============================================================================
-- PlatPlus + · 08_atualizar_cargos.sql
-- SÓ para bancos criados ANTES desta versão. Pode rodar mais de uma vez.
--
-- O que muda:
--   • 4 cargos com hierarquia: Estagiário (colaborador), Gestor PMO (gestor),
--     Líder de PMO (gestor_geral) e Mentor de Projetos (coordenador).
--     Quem aprova/cadastra/edita/exclui quem: só quem está acima
--     (Mentor aprova Mentor).
--   • Projeto ganha lider_pmo_id e mentor_id.
--   • Pessoa ganha turno (turno_inicio / turno_fim). O turno do grupo é
--     calculado pelo site a partir dos integrantes.
-- ============================================================================

alter table public.projetos
  add column if not exists lider_pmo_id uuid references public.usuarios (id) on delete set null,
  add column if not exists mentor_id    uuid references public.usuarios (id) on delete set null;

alter table public.usuarios
  add column if not exists turno_inicio text check (turno_inicio ~ '^[0-2][0-9]:[0-5][0-9]$'),
  add column if not exists turno_fim    text check (turno_fim ~ '^[0-2][0-9]:[0-5][0-9]$');

alter table public.usuarios drop constraint if exists usuarios_turno_check;
alter table public.usuarios add constraint usuarios_turno_check check (turno_fim > turno_inicio);

-- Nível de cada cargo: Estagiário 1 · Gestor PMO 2 · Líder de PMO 3 · Mentor 4
create or replace function public.nivel_do_papel(p_papel text)
returns integer language sql immutable as $$
  select case p_papel when 'colaborador' then 1 when 'gestor' then 2
                      when 'gestor_geral' then 3 when 'coordenador' then 4 else 0 end
$$;

-- Posso aprovar / cadastrar / editar / excluir alguém deste cargo?
-- Só quem está ACIMA dele. Exceção: Mentor gere Mentor.
create or replace function public.posso_gerir_papel(p_papel text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(
    public.nivel_do_papel(public.meu_papel()) >= 2
    and (public.nivel_do_papel(public.meu_papel()) = 4
         or public.nivel_do_papel(public.meu_papel()) > public.nivel_do_papel(p_papel)),
    false)
$$;


create or replace function public.novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_nome    text := coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1));
  v_ra      text := coalesce(new.raw_user_meta_data ->> 'ra', new.id::text);
  v_papel   text := coalesce(new.raw_user_meta_data ->> 'papel', 'colaborador');
  v_interno boolean := coalesce((new.raw_user_meta_data ->> 'cadastro_interno')::boolean, false);
  v_status  text := 'pendente';
  v_inicio  text := nullif(new.raw_user_meta_data ->> 'turno_inicio', '');
  v_fim     text := nullif(new.raw_user_meta_data ->> 'turno_fim', '');
  v_nome_papel text;
begin
  if v_papel not in ('coordenador', 'gestor_geral', 'gestor', 'colaborador') then
    v_papel := 'colaborador';
  end if;
  -- Ainda não existe Mentor ativo? Este é o primeiro: entra direto
  -- (depois disso, Mentor só entra aprovado por outro Mentor)
  if v_papel = 'coordenador'
     and not exists (select 1 from public.usuarios
                     where papel = 'coordenador' and status = 'ativo') then
    v_status := 'ativo';
  end if;

  -- Nome do papel como aparece na tela
  v_nome_papel := case v_papel when 'coordenador' then 'Mentor de Projetos' when 'gestor_geral' then 'Líder de PMO'
                               when 'gestor' then 'Gestor PMO' else 'Estagiário' end;

  insert into public.usuarios (id, nome, ra, email, papel, status, turno_inicio, turno_fim)
  values (new.id, v_nome, v_ra, lower(new.email), v_papel, v_status, v_inicio, v_fim);

  insert into public.auditoria (usuario, acao)
  values (v_nome, case when v_interno then 'Foi cadastrado como ' else 'Pediu acesso como ' end || v_nome_papel);

  -- Pedido de acesso pela tela "Criar acesso": avisa quem aprova
  if v_status = 'pendente' and not v_interno then
    insert into public.notificacoes (tipo, mensagem, link)
    values ('alocacao', v_nome || ' pediu acesso como ' || v_nome_papel, 'pessoas.html');
  end if;
  return new;
end $$;

create or replace function public.excluir_usuario(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_id = auth.uid() then
    raise exception 'Você não pode excluir a si mesmo.';
  end if;
  if not exists (select 1 from public.usuarios
                 where id = p_id and public.posso_gerir_papel(papel)) then
    raise exception 'Você não tem permissão para excluir esta pessoa.';
  end if;
  update public.grupos set lider_id = null where lider_id = p_id;
  delete from auth.users where id = p_id;
end $$;

create or replace function public.proteger_usuarios()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- O próprio sistema (gatilhos, painel do Supabase) pode tudo
  if auth.uid() is null then
    return new;
  end if;

  -- Mexendo em OUTRA pessoa: o cargo antigo E o novo precisam estar abaixo do meu
  if old.id <> auth.uid() then
    if not (public.posso_gerir_papel(old.papel) and public.posso_gerir_papel(new.papel)) then
      raise exception 'Você não pode gerenciar este cargo.';
    end if;
    if public.e_gestor() and (new.papel <> old.papel or new.email <> old.email) then
      raise exception 'O Gestor PMO não muda cargo nem e-mail.';
    end if;
    return new;
  end if;

  -- A própria pessoa: só dados pessoais e a marca de "trocar senha"
  if old.id = auth.uid() then
    if new.papel <> old.papel or new.status <> old.status or new.email <> old.email
       or new.projeto_ids is distinct from old.projeto_ids
       or new.grupo_id is distinct from old.grupo_id then
      raise exception 'Você só pode mudar os seus dados pessoais.';
    end if;
    return new;
  end if;

  raise exception 'Você não tem permissão para esta ação.';
end $$;

drop policy if exists "usuarios: ver" on public.usuarios;
create policy "usuarios: ver" on public.usuarios for select using (
  id = auth.uid()                                     -- o próprio perfil (mesmo pendente)
  or public.e_coordenador()
  or (public.e_gestor() and (
        grupo_id = any (public.grupos_do_gestor())
        or projeto_ids && public.projetos_que_lidero()  -- && = "tem algum em comum"
        or (status <> 'ativo' and papel = 'colaborador')))   -- Estagiários para aprovar
  -- Líderes de PMO e Mentores ativos: todo mundo aprovado vê o nome
  -- (aparecem no cadastro e nos detalhes dos projetos)
  or (public.meu_papel() is not null and status = 'ativo' and papel in ('coordenador', 'gestor_geral'))
  or (public.meu_papel() = 'colaborador'
      and status = 'ativo' and grupo_id is not null and grupo_id = public.meu_grupo())
);

drop policy if exists "usuarios: alterar" on public.usuarios;
drop policy if exists "usuarios: excluir" on public.usuarios;
-- Mexer em outra pessoa: só no cargo abaixo do meu (Mentor: todos).
-- O "with check" impede promover alguém para um cargo que eu não gerencio.
create policy "usuarios: alterar" on public.usuarios for update
using (id = auth.uid() or public.posso_gerir_papel(papel))
with check (id = auth.uid() or public.posso_gerir_papel(papel));

create policy "usuarios: excluir" on public.usuarios for delete
  using (public.posso_gerir_papel(papel));
