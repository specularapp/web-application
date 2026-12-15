-- O compromisso confirmado com o contato: quando a equipe confirma (pelo cartão da conversa), fica a hora em que
-- isso aconteceu. Nulo é o que ainda não foi confirmado. Não é uma situação nova: o compromisso segue agendado, e
-- a tela só mostra a confirmação enquanto ele está agendado.

alter table public.calendar_events
  add column confirmed_at timestamptz;
