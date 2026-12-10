-- A logo horizontal da equipe, o símbolo com o nome, larga: é a marca que os documentos levam no cabeçalho.
-- A logo quadrada de sempre (`logo_url`) segue como o ícone do avatar, do menu e da vitrine. O balde continua sem
-- SVG: quem envia em SVG tem o desenho convertido em imagem no navegador antes de subir.
alter table public.organizations
  add column horizontal_logo_url text check (public.text_len_ok(horizontal_logo_url, 1, 500));
