-- O modelo do documento (2026-12-10, a pedido: "mais 3 padrões para gerar orçamento ... às vezes 1 estilo não atende
-- muito bem 1 cliente"). Cada orçamento guarda o desenho em que sai para o cliente: o padrão de sempre ou um dos três
-- em preto e branco, minimalistas, que nasceram dele. O link público lê a linha inteira, então o modelo chega lá sem
-- mexer na função do token.
create type public.quote_layout as enum ('standard', 'essential', 'compact', 'summary');

alter table public.quotes
  add column layout public.quote_layout not null default 'standard';
