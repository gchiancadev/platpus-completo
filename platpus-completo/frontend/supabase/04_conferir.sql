-- ============================================================================
-- PlatPlus + · 04_conferir.sql — CONSULTAS ÚTEIS (rode quando precisar)
-- ============================================================================

-- 1. As tabelas foram criadas e estão com RLS ligado? (rowsecurity = true)
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;

-- 2. Quem está cadastrado e em que situação
select nome, ra, email, papel, status, trocar_senha from public.usuarios order by criado_em;

-- 3. Socorro: aprovar alguém "na mão" (ex.: o 1º Mentor ficou pendente)
-- update public.usuarios set status = 'ativo' where ra = 'COLE_O_RA';

-- 4. Socorro: obrigar alguém a trocar a senha no próximo acesso
-- update public.usuarios set trocar_senha = true where ra = 'COLE_O_RA';

-- 5. Recomeçar do zero (APAGA TUDO, inclusive os logins). Cuidado!
-- delete from auth.users;            -- apaga logins e, em cascata, os perfis
-- truncate public.tarefas, public.projetos, public.grupos,
--          public.notificacoes, public.auditoria cascade;
