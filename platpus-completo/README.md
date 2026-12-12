# PlatPlus

Projeto PlatPlus — ENIAC Academy. A versão integrada utiliza Java + Spring Boot no backend e PostgreSQL/Supabase como banco de dados.

## Pastas

- `frontend/`: HTML, CSS e JavaScript.
- `backend/`: API REST Java 21 + Spring Boot, JPA e Flyway.
- `docs/`: instruções de integração e observações técnicas.

## Começar

Consulte [`docs/INTEGRACAO_JAVA.md`](docs/INTEGRACAO_JAVA.md) para configurar a conexão com PostgreSQL, executar as migrations e iniciar o backend e o frontend.

**Atenção:** nesta etapa a autenticação está desativada e os endpoints não possuem proteção. Tarefas, notificações e auditoria ainda não foram integradas ao backend. Não utilizar em produção.
