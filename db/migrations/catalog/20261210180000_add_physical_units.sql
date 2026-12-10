-- As unidades físicas do produto (2026-12-10, a pedido: "venda tanto de produto quanto serviço segmentado"). Serviço
-- se cobra por projeto, hora ou mês; produto é coisa que se conta na prateleira, e a contagem tem unidade. Num arquivo
-- só delas porque o valor novo de um enum não pode ser usado na mesma transação que o criou, e a migração seguinte já
-- separa as unidades por tipo.

alter type public.catalog_unit add value if not exists 'box';
alter type public.catalog_unit add value if not exists 'pack';
alter type public.catalog_unit add value if not exists 'kit';
alter type public.catalog_unit add value if not exists 'roll';
alter type public.catalog_unit add value if not exists 'meter';
alter type public.catalog_unit add value if not exists 'square_meter';
alter type public.catalog_unit add value if not exists 'kilogram';
