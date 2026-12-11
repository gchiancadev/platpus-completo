# PlatPlus + — Eniac (Departamento de Estágio / PMO)

Repositório com as duas partes do projeto:

| Pasta | O que é | Como rodar |
|---|---|---|
| `frontend/` | Site em HTML, CSS e JavaScript puros. Fala **direto com o Supabase** (ou roda em modo demonstração, sem banco). | Abra `frontend/index.html` (ou use o Live Server). Guia completo em [`frontend/README.md`](frontend/README.md). |
| `backend/` | API REST em Java 21 + Spring Boot, com migrações Flyway para PostgreSQL. | Veja abaixo. |

## Frontend (versão atual)

- Login por RA ou e-mail, 4 cargos (Mentor de Projetos, Líder de PMO, Gestor PMO, Estagiário),
  projetos, sprints, kanban com aprovação, grupos, setores, notificações, arquivos por sprint e auditoria.
- Banco: rode `frontend/supabase/01_tabelas.sql` e `02_seguranca.sql` no SQL Editor do Supabase
  e cole a URL e a chave **anon** em `frontend/js/config.js`.
- Sem chaves configuradas, funciona em **modo demonstração** (dados no navegador).
  Usuários de exemplo: RA `100001` (Mentor) ou `202601` (Estagiário), senha `plastplus`.

## Backend (API Java)

1. Copie `backend/.env.example` para `backend/.env` e preencha `DB_URL`, `DB_USERNAME` e `DB_PASSWORD`.
2. Rode: `cd backend && ./mvnw spring-boot:run` (no Windows: `mvnw.cmd spring-boot:run`).
3. A API sobe em `http://localhost:8080`. O Flyway cria as tabelas sozinho.

Endpoints: `/api/usuarios`, `/api/setores`, `/api/grupos`, `/api/projetos`, `/api/sprint`
(e `/api/sprint/projeto/{projetoId}`).

## ⚠️ Atenção: os dois ainda não estão ligados

O frontend e a API Java usam **modelos de banco diferentes** e hoje funcionam separados.
**Não use o mesmo banco para os dois**: as tabelas têm os mesmos nomes (`usuarios`, `projetos`, `grupos`...)
mas colunas diferentes.

| Assunto | Frontend / Supabase | Backend Java (Flyway) |
|---|---|---|
| Cargos | `coordenador`, `gestor_geral`, `gestor`, `colaborador` | `SUPERVISOR`, `PMO`, `GESTOR`, `ESTAGIARIO` |
| Turno | horário (`turno_inicio`/`turno_fim`, ex.: 08:00–14:00) | `MATUTINO`, `VESPERTINO`, `N1`, `N2` |
| Capacidade do grupo | 1 a 12 | 1 a 4 |
| Membros do grupo | `usuarios.grupo_id` | tabela `grupo_membros` |
| Sprints | JSON dentro de `projetos.sprints` | tabela `sprints` |
| Login | Supabase Auth | não existe |
| Tarefas, notificações, auditoria | existem | só a tabela de tarefas (sem API) |

Para usar a API Java como backend do site é preciso alinhar esses modelos e trocar o `frontend/js/banco.js`
para chamar a API em vez do Supabase.
