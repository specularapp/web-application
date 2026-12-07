-- O telefone da pessoa (2026-12-06, a pedido na página da conta: "em apresentação precisa ter como colocar número
-- de telefone"). Mora em `profiles`, ao lado do nome, porque é dado da pessoa e não da equipe; as policies que já
-- existem (só ela lê e escreve a própria linha) valem sem mudar nada. Guardado só com os dígitos, com DDD, como o
-- telefone dos clientes: 10 dígitos para fixo e 11 para celular; vazio é nulo.

alter table public.profiles
  add column phone text
  constraint profiles_phone_digits check (phone is null or phone ~ '^[0-9]{10,11}$');

comment on column public.profiles.phone is
  'Telefone da pessoa, só os dígitos com DDD (10 para fixo, 11 para celular). Nulo quando não informado.';
