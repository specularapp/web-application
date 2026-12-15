-- Os valores da conversa, que a equipe edita na ficha (2026-12-14, a pedido: "preciso conseguir alterar os campos de
-- valores da ficha"): o valor da venda e o valor em negociação, em centavos. Nulo é "sem valor digitado": a ficha
-- mostra então a soma dos orçamentos da conversa.

alter table public.inbox_conversations
  add column sold_value bigint,
  add column negotiation_value bigint;

alter table public.inbox_conversations
  add constraint inbox_conversations_sold_value_check check (sold_value is null or sold_value between 0 and 100000000000),
  add constraint inbox_conversations_negotiation_value_check check (negotiation_value is null or negotiation_value between 0 and 100000000000);
