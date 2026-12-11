-- ============================================================================
-- PlatPlus + · 02_seguranca.sql — QUEM PODE VER E MEXER EM QUÊ
-- Rode DEPOIS do 01_tabelas.sql (SQL Editor → New query → cole → Run).
--
-- Como funciona:
--   • RLS (Row Level Security) = regras por LINHA. Com o RLS ligado, cada
--     consulta do site só devolve/altera as linhas que a "policy" permite.
--   • Funções de apoio (meu_papel, posso_ver_projeto...) deixam as regras curtas.
--     "security definer" = a função roda com permissão do dono, então ela
--     consegue consultar as tabelas sem cair nas próprias regras (sem loop).
--   • Gatilhos (triggers) conferem COLUNAS: ex.: o Estagiário pode atualizar
--     uma tarefa, mas só a coluna etapa.
--
-- A regra de negócio (4 cargos):
--   Mentor de Projetos (coordenador) e Líder de PMO (gestor_geral) → veem
--                 TODOS os projetos e grupos.
--   Gestor PMO (gestor) → vê só os projetos em que é responsável (gestor_id),
--                 os grupos deles e as pessoas ligadas.
--   Estagiário (colaborador) → vê só o seu projeto e as pessoas do seu grupo.
--   Quem aprova/cadastra/edita/exclui quem (função posso_gerir_papel):
--     Estagiário ← Gestor PMO e acima · Gestor PMO ← Líder de PMO e Mentor
--     Líder de PMO ← Mentor · Mentor ← Mentor
--   Pendente / recusado → não vê nada (só o próprio perfil).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. FUNÇÕES DE APOIO
-- ---------------------------------------------------------------------------

-- Papel de quem está logado, SÓ se estiver aprovado (senão null)
create or replace function public.meu_papel()
returns text language sql stable security definer set search_path = public as $$
  select papel from public.usuarios where id = auth.uid() and status = 'ativo'
$$;

-- Acesso TOTAL: Mentor (coordenador) ou Gestor (gestor_geral).
-- O nome da função ficou e_coordenador porque "coordenador" é a chave
-- guardada no banco; na tela ela aparece como Mentor.
create or replace function public.e_coordenador()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() in ('coordenador', 'gestor_geral'), false)
$$;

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

create or replace function public.e_gestor()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = 'gestor', false)
$$;

create or replace function public.meu_grupo()
returns uuid language sql stable security definer set search_path = public as $$
  select grupo_id from public.usuarios where id = auth.uid()
$$;

create or replace function public.meus_projetos()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(projeto_ids, '{}') from public.usuarios where id = auth.uid()
$$;

-- Ids dos projetos que eu lidero (Gestor)
create or replace function public.projetos_que_lidero()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.projetos where gestor_id = auth.uid()
$$;

-- Ids dos grupos do Gestor: dos projetos que lidera ou criados por ele
create or replace function public.grupos_do_gestor()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}') from public.grupos
  where projeto_id = any (public.projetos_que_lidero()) or criado_por = auth.uid()
$$;

-- Eu posso ver este projeto?
create or replace function public.posso_ver_projeto(p_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.e_coordenador()
    or (public.e_gestor() and p_id = any (public.projetos_que_lidero()))
    or (public.meu_papel() = 'colaborador' and (
          p_id = any (public.meus_projetos())
          or exists (select 1 from public.projetos p
                     where p.id = p_id and p.grupo_id is not null
                       and p.grupo_id = public.meu_grupo())))
$$;

-- ---------------------------------------------------------------------------
-- 2. CADASTRO AUTOMÁTICO DO PERFIL
-- Quando um login é criado (tela "Criar acesso" ou Pessoas → Cadastrar),
-- este gatilho cria a linha em public.usuarios. TODO MUNDO nasce pendente,
-- menos o PRIMEIRO Mentor do sistema.
-- ---------------------------------------------------------------------------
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

drop trigger if exists ao_criar_login on auth.users;
create trigger ao_criar_login
  after insert on auth.users
  for each row execute function public.novo_usuario();

-- ---------------------------------------------------------------------------
-- 3. FUNÇÕES CHAMADAS PELO SITE (Banco.entrar, Banco.proximoCodigo, Banco.remover)
-- ---------------------------------------------------------------------------

-- Login por RA: devolve o e-mail daquele RA (o Supabase Auth entra por e-mail)
create or replace function public.email_do_ra(p_ra text)
returns text language sql stable security definer set search_path = public as $$
  select email from public.usuarios where ra = p_ra
$$;
grant execute on function public.email_do_ra(text) to anon, authenticated;

-- Próximo número de projeto (o Gestor não enxerga os projetos dos outros)
create or replace function public.proximo_codigo()
returns integer language sql volatile security definer set search_path = public as $$
  select coalesce(max(codigo), 1800) + 1 from public.projetos
$$;
grant execute on function public.proximo_codigo() to authenticated;

-- Excluir uma pessoa: apaga o LOGIN (auth.users) e, em cascata, o perfil.
-- Exclui quem está acima do cargo da pessoa (posso_gerir_papel), menos a si mesmo.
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
grant execute on function public.excluir_usuario(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. LIGAR O RLS EM TODAS AS TABELAS
-- ---------------------------------------------------------------------------
alter table public.usuarios     enable row level security;
alter table public.projetos     enable row level security;
alter table public.grupos       enable row level security;
alter table public.tarefas      enable row level security;
alter table public.notificacoes enable row level security;
alter table public.auditoria    enable row level security;
alter table public.setores      enable row level security;

-- ---------------------------------------------------------------------------
-- 5. USUÁRIOS
-- ---------------------------------------------------------------------------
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

-- Sem policy de INSERT: quem cria o perfil é o gatilho novo_usuario.

-- Mexer em outra pessoa: só no cargo abaixo do meu (Mentor: todos).
-- O "with check" impede promover alguém para um cargo que eu não gerencio.
create policy "usuarios: alterar" on public.usuarios for update
using (id = auth.uid() or public.posso_gerir_papel(papel))
with check (id = auth.uid() or public.posso_gerir_papel(papel));

create policy "usuarios: excluir" on public.usuarios for delete
  using (public.posso_gerir_papel(papel));

-- Gatilho: confere QUAIS colunas cada um pode mudar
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

drop trigger if exists antes_de_alterar_usuario on public.usuarios;
create trigger antes_de_alterar_usuario
  before update on public.usuarios
  for each row execute function public.proteger_usuarios();

-- ---------------------------------------------------------------------------
-- 6. PROJETOS
-- ---------------------------------------------------------------------------
create policy "projetos: ver" on public.projetos for select
  using (public.posso_ver_projeto(id));

create policy "projetos: criar" on public.projetos for insert with check (
  public.e_coordenador() or (public.e_gestor() and gestor_id = auth.uid())
);

create policy "projetos: alterar" on public.projetos for update
  using (public.posso_ver_projeto(id))
  with check (public.e_coordenador()
              or (public.e_gestor() and gestor_id = auth.uid())
              or public.meu_papel() = 'colaborador');

create policy "projetos: excluir" on public.projetos for delete
  using (public.e_coordenador());

-- Estagiário só mexe na lista de links de arquivos (coluna arquivos)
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

drop trigger if exists antes_de_alterar_projeto on public.projetos;
create trigger antes_de_alterar_projeto
  before update on public.projetos
  for each row execute function public.proteger_projetos();

-- ---------------------------------------------------------------------------
-- 7. GRUPOS
-- ---------------------------------------------------------------------------
create policy "grupos: ver" on public.grupos for select using (
  public.e_coordenador()
  or (public.e_gestor() and id = any (public.grupos_do_gestor()))
  or id = public.meu_grupo()
);

create policy "grupos: criar" on public.grupos for insert with check (
  public.e_coordenador() or public.e_gestor()
);

create policy "grupos: alterar" on public.grupos for update
  using (public.e_coordenador() or (public.e_gestor() and id = any (public.grupos_do_gestor())))
  with check (public.e_coordenador() or public.e_gestor());

create policy "grupos: excluir" on public.grupos for delete using (
  public.e_coordenador() or (public.e_gestor() and id = any (public.grupos_do_gestor()))
);

-- ---------------------------------------------------------------------------
-- 8. TAREFAS
-- ---------------------------------------------------------------------------
create policy "tarefas: ver" on public.tarefas for select
  using (public.posso_ver_projeto(projeto_id));

create policy "tarefas: criar" on public.tarefas for insert with check (
  (public.e_coordenador() or public.e_gestor()) and public.posso_ver_projeto(projeto_id)
);

create policy "tarefas: alterar" on public.tarefas for update
  using (public.posso_ver_projeto(projeto_id));

create policy "tarefas: excluir" on public.tarefas for delete using (
  (public.e_coordenador() or public.e_gestor()) and public.posso_ver_projeto(projeto_id)
);

-- Estagiário só move o cartão (coluna etapa) e NUNCA conclui:
-- ele leva até "pendente-aprovacao" e o Gestor PMO (ou acima) aprova.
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

drop trigger if exists antes_de_alterar_tarefa on public.tarefas;
create trigger antes_de_alterar_tarefa
  before update on public.tarefas
  for each row execute function public.proteger_tarefas();

-- ---------------------------------------------------------------------------
-- 9. NOTIFICAÇÕES E AUDITORIA
-- Mentor, Líder de PMO e Gestor PMO veem TODAS as notificações.
-- Estagiário: só as do(s) projeto(s) dele (sprints, Kanban, arquivos, equipe).
-- ---------------------------------------------------------------------------
create or replace function public.posso_ver_notificacao(p_projeto uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.e_coordenador() or public.e_gestor()
    or (public.meu_papel() = 'colaborador' and p_projeto is not null
        and public.posso_ver_projeto(p_projeto))
$$;

create policy "notificacoes: ver" on public.notificacoes for select
  using (public.posso_ver_notificacao(projeto_id));
create policy "notificacoes: criar" on public.notificacoes for insert
  with check (auth.uid() is not null);
create policy "notificacoes: marcar lida" on public.notificacoes for update
  using (public.posso_ver_notificacao(projeto_id));
create policy "notificacoes: excluir" on public.notificacoes for delete
  using (public.e_coordenador());

create policy "auditoria: ver" on public.auditoria for select
  using (public.e_coordenador());
create policy "auditoria: registrar" on public.auditoria for insert
  with check (auth.uid() is not null);
-- Sem policy de update/delete: ninguém altera nem apaga o histórico.

-- ---------------------------------------------------------------------------
-- 10. SETORES: todos os aprovados veem; só Mentor e Líder de PMO (acesso
-- total) cadastram, renomeiam e excluem. Setor em uso não sai: o banco
-- recusa (on delete restrict).
-- ---------------------------------------------------------------------------
create policy "setores: ver" on public.setores for select
  using (public.meu_papel() is not null);
create policy "setores: cadastrar" on public.setores for insert
  with check (public.e_coordenador());
create policy "setores: renomear" on public.setores for update
  using (public.e_coordenador());
create policy "setores: excluir" on public.setores for delete
  using (public.e_coordenador());
