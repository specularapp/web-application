-- A conexão com a Meta por OAuth (2026-12-07, a pedido: "integrar o app com a Meta"). Até aqui a equipe colava o id
-- e o token na tela; agora ela também entra pelo login da Meta (Login do Facebook para empresas no WhatsApp e no
-- Messenger, login do Instagram no Instagram) e o servidor descobre o número, a página ou a conta sozinho.
--
-- O que muda em `channel_connections`:
--   * o canal Messenger, pela página do Facebook;
--   * `auth_method`, para saber se a conexão veio do token colado ou do login da Meta;
--   * `account_id`, a conta por trás do canal: a conta do WhatsApp Business (WABA) no WhatsApp, que é por onde se
--     leem os modelos aprovados; vazio no Instagram e no Messenger, onde o próprio `external_id` já é a conta;
--   * `token_expires_at`, porque o token do Instagram vale 60 dias e precisa ser renovado antes de vencer;
--   * `pin_cipher`, o PIN da verificação em duas etapas que o servidor escolhe ao registrar um número novo na Cloud
--     API, cifrado como o token e fora do alcance da tela.
--
-- O `authenticated` continua sem `select` nas colunas cifradas: a concessão por coluna da migração anterior não
-- cobre colunas novas, então só as que a tela pode ler entram no grant abaixo.

alter type public.channel_kind add value if not exists 'messenger';

alter table public.channel_connections
  add column auth_method text not null default 'manual' check (auth_method in ('manual', 'oauth')),
  add column account_id text check (account_id is null or account_id ~ '^[0-9]{5,30}$'),
  add column token_expires_at timestamptz,
  add column pin_cipher text check (pin_cipher is null or char_length(pin_cipher) between 20 and 400);

grant select (auth_method, account_id, token_expires_at) on public.channel_connections to authenticated;
