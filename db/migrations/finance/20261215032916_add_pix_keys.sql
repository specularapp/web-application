-- As chaves Pix de cada conta (2026-12-15, a pedido: "em contas bancárias, coloque chaves para aquele banco, e que
-- eu consiga usar direto na hora de mandar o Pix para não ter que preencher sempre"). Quem recebe e a cidade são os
-- dois campos que o BR Code exige além da chave; as chaves são até cinco por conta, cada uma com o tipo.

alter table public.finance_accounts
  add column pix_holder text check (pix_holder is null or char_length(pix_holder) between 2 and 25),
  add column pix_city text check (pix_city is null or char_length(pix_city) between 2 and 15),
  add column pix_keys jsonb not null default '[]'::jsonb;

alter table public.finance_accounts
  add constraint finance_accounts_pix_keys_shape check (jsonb_typeof(pix_keys) = 'array' and jsonb_array_length(pix_keys) <= 5);
