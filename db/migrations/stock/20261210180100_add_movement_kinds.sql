-- A entrada e a saída feitas à mão no estoque (2026-12-10, a pedido: "faça também a parte para controle de estoque"):
-- compra e produção entram, perda, avaria, uso interno e amostra saem. Até aqui só os documentos de venda mexiam no
-- saldo, e o resto era um ajuste pelo formulário do catálogo. Num arquivo só delas pelo mesmo motivo das unidades: a
-- migração seguinte já usa os valores novos nas regras da tabela.

alter type public.stock_movement_kind add value if not exists 'entry';
alter type public.stock_movement_kind add value if not exists 'exit';
