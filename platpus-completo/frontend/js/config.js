/* ==========================================================================
   PlatPlus + · config.js — CHAVES DO BANCO DE DADOS (Supabase)

   É SÓ AQUI que vocês mexem para ligar o banco de dados.

   Como pegar as chaves (passo a passo completo no README.md):
     1. Acesse https://supabase.com, entre e clique em "New project".
     2. No projeto, abra o "SQL Editor" e rode, NESTA ORDEM, os arquivos
        da pasta supabase/: 01_tabelas.sql e 02_seguranca.sql.
     3. Em Project Settings → API (ou "Connect"), copie:
          • Project URL           → campo url
          • anon / public key     → campo chaveAnonima
     4. Em Authentication → Sign In / Providers → Email, DESLIGUE
        "Confirm email" (assim quem é cadastrado já entra com a senha padrão).

   NUNCA coloque aqui a chave "service_role": ela ignora toda a segurança.
   A chave "anon" pode ficar no site: quem protege os dados são as regras
   (RLS) criadas pelo 02_seguranca.sql.

   Enquanto os campos estiverem com "COLE_AQUI", o site funciona em
   MODO DEMONSTRAÇÃO: os dados ficam salvos só no seu navegador
   (localStorage) e já vêm alguns exemplos para testar.
   ========================================================================== */

const PLASTPLUS_CONFIG = {
  supabase: {
    url: "COLE_AQUI_A_PROJECT_URL",          // ex.: https://abcdefgh.supabase.co
    chaveAnonima: "COLE_AQUI_A_ANON_KEY",    // começa com "eyJ..." ou "sb_publishable_..."
  },

  // Versão da biblioteca do Supabase carregada pela internet (CDN).
  versaoSupabase: "2",

  // Senha que a pessoa recebe quando é CADASTRADA por um Gestor ou Mentor
  // (se o campo senha do formulário ficar em branco). No primeiro acesso,
  // a plataforma obriga a trocar.
  senhaPadrao: "PlatPlus",

  // Domínios de e-mail aceitos no cadastro.
  dominiosPermitidos: ["eniac.edu.br", "eniac.br"],

  // true = mesmo com as chaves preenchidas, usa o modo demonstração.
  // Útil para apresentar em sala sem internet.
  forcarDemonstracao: false,
};
