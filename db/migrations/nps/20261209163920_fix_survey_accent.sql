-- A cor de destaque da pesquisa é um token da paleta da casa (`var(--sys-blue)`), que funciona nos dois temas, e não um
-- hexadecimal: a regra da tabela passa a aceitar os dois, e o padrão vira o azul da paleta.
alter table public.nps_surveys drop constraint nps_surveys_accent_check;
alter table public.nps_surveys
  add constraint nps_surveys_accent_check check (accent ~ '^(#[0-9a-fA-F]{6}|var\(--sys-[a-z]+\))$'),
  alter column accent set default 'var(--sys-blue)';
