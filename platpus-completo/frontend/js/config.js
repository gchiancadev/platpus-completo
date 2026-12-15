/* Configuração da API Java/Spring Boot. Não coloque credenciais do banco aqui. */
const PLASTPLUS_CONFIG = {
  apiBaseUrl: "https://platpus-completo-production.up.railway.app/api",
  // Ambiente temporário de desenvolvimento: login por RA/e-mail sem validação de senha.
  // NÃO publique nem disponibilize na internet enquanto Spring Security não estiver configurado.
  autenticacaoDesativada: true,
  senhaPadrao: "Não habilitada nesta versão",
};
