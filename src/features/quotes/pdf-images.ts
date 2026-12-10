import "server-only";
import sharp, { type Sharp } from "sharp";
import { avatarSvg } from "@/components/ui/avatar/shape";
import { artworkSvg } from "@/lib/artwork";
import { coverNotch, QUOTE_NOTCH } from "@/lib/cover-notch";
import { iconButtonCornerRadius, roundedRectPath } from "@/lib/corners";
import { svgToken } from "@/lib/generated-svg";
import type { Quote, QuoteLine } from "./summary";

/**
 * As imagens do documento em PDF, desenhadas em processo e entregues em PNG. É o que permite o PDF levar os
 * mesmos rostos e as mesmas artes da tela, em vez de um substituto: o Lorelei do avatar e o Icons do
 * catálogo já nascem aqui dentro (`@dicebear`, sem rede), e o `sharp`, que o projeto já tem, os rasteriza.
 *
 * O react-pdf só desenha PNG e JPEG, então tudo passa por aqui: o desenho gerado, e também a foto de fora,
 * que assim entra normalizada, sem depender do formato que o outro lado serviu.
 *
 * O recorte usa o mesmo arco circular do `border-radius` da tela por meio de `roundedRectPath`.
 */

export type PdfImage = { data: Buffer; format: "png" };

/**
 * Quatro vezes o lado que a imagem ocupa no papel. Em 72 pontos por polegada, quatro vezes é cerca de 300
 * pontos por polegada, a régua de gráfica: acima disso o arquivo engorda sem a vista ganhar nada.
 */
const DENSITY = 4;

/** Quanto a foto de fora tem para chegar antes de o documento seguir com o desenho gerado. */
const FETCH_TIMEOUT = 4000;

/**
 * O anel do fundo da folha em volta da logo da equipe, o `box-shadow: 0 0 0 3px var(--color-bg)` da tela: é
 * ele que separa a logo da aura. No PDF ele é desenhado no próprio arquivo, porque sombra não existe lá; o
 * documento devolve o espaço com margem negativa, já que na tela a sombra não ocupa lugar.
 */
export const LOGO_RING = 3;

/** A cor do anel é a da folha, `--color-bg` no tema claro. */
const RING_COLOR = "#fbfbfc";

/** O azulejo do rosto desenhado: o cinza quase branco do `Avatar` no tema claro (`--color-bg-secondary`). */
const AVATAR_TILE = "#f2f2f7";

/* O DiceBear entrega o SVG só com `viewBox`, e sem largura o `sharp` o rasteriza no tamanho do próprio
   desenho, que no Loops são 100 pixels. Dizer o tamanho no arquivo faz o traço ser gerado já grande, o que
   sai nítido; ampliar depois não desfaz o serrilhado. */
const sizedSvg = (svg: string, px: number) => svg.replace("<svg", `<svg width="${px}" height="${px}"`);

/** O PNG de um desenho vetorial no tamanho pedido, sem recorte: é o caso da arte da linha, que já é solta. */
async function rasterize(svg: string, px: number): Promise<PdfImage> {
  const data = await sharp(Buffer.from(sizedSvg(svg, px))).png().toBuffer();
  return { data, format: "png" };
}

/**
 * O azulejo quadrado de canto macio: o fundo, a imagem cobrindo o quadrado e a máscara do rounded por
 * cima, na ordem em que o `sharp` aplica as camadas. `dest-in` fica por último de propósito, porque ele
 * recorta o que já está desenhado.
 */
async function roundedTile(image: Sharp, side: number, radius: number, background: string, ring = 0): Promise<PdfImage> {
  /* O `sharp` só aceita pixel inteiro e recusa o resto com erro, então o arredondamento mora aqui, onde a
     medida da folha encontra o rasterizador: qualquer lado que venha de uma conta, e não de um número escrito
     à mão, chega fracionário mais cedo ou mais tarde, e um selo de 59,2 já derrubou a rota do PDF inteira
     (relato de 2026-09-10). Fração de pixel na folha não muda o desenho. */
  const px = Math.round(side * DENSITY);
  const shape = (size: number, corner: number, fill: string) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><path d="${roundedRectPath(size, size, corner)}" fill="${fill}"/></svg>`);

  const content = await image.resize(px, px, { fit: "cover" }).png().toBuffer();
  const tile = await sharp({ create: { width: px, height: px, channels: 4, background } })
    .composite([{ input: content }, { input: shape(px, radius * DENSITY, "#ffffff"), blend: "dest-in" }])
    .png()
    .toBuffer();

  if (ring === 0) return { data: tile, format: "png" };

  const outer = Math.round((side + ring * 2) * DENSITY);
  const data = await sharp(shape(outer, (radius + ring) * DENSITY, RING_COLOR))
    .composite([{ input: tile, top: ring * DENSITY, left: ring * DENSITY }])
    .png()
    .toBuffer();

  return { data, format: "png" };
}

/** A foto de fora, quando ela chega: sem ela o documento não para, e o rosto desenhado entra no lugar. */
async function fetchImage(url: string) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
    if (!response.ok) return null;
    return sharp(Buffer.from(await response.arrayBuffer()));
  } catch {
    return null;
  }
}

/**
 * O avatar da pessoa ou a logo da equipe, no lado e no raio que o componente da tela usa: a foto quando há,
 * e o rosto desenhado sobre o cinza quase branco quando não há, que é a mesma regra do `Avatar`.
 */
async function avatarTile(name: string, url: string | null, side: number, radius: number, ring = 0): Promise<PdfImage> {
  const photo = url ? await fetchImage(url) : null;
  if (photo) return roundedTile(photo, side, radius, "#ffffff", ring);

  const face = sharp(Buffer.from(sizedSvg(avatarSvg(svgToken(name)), side * DENSITY)));
  return roundedTile(face, side, radius, AVATAR_TILE, ring);
}

/* A mesma semente da tela, para o desenho ser o mesmo: o traço nasce do id, e o matiz é o cinza da folha
   neutra (2026-10-26, a pedido: "tire essas cores do documento"). */
const artworkOf = (line: QuoteLine) => artworkSvg("icons", "gray", svgToken(line.catalogItemId ?? line.id));

/**
 * O azulejo do item na folha: **a foto do catálogo quando há**, e a arte gerada quando não há (2026-09-17, a
 * pedido). Mesma regra do `avatarTile`, e a mesma que a tela segue no `CatalogArtwork`, para o PDF e a folha
 * mostrarem o mesmo item. Foto que não responde cai na arte, como o rosto de fora já caía: uma imagem fora
 * do ar não pode derrubar o documento inteiro.
 */
async function lineTile(line: QuoteLine): Promise<PdfImage> {
  const photo = line.imageUrl ? await fetchImage(line.imageUrl) : null;
  if (photo) return roundedTile(photo, ARTWORK_SIDE, ARTWORK_SIDE / 2, "#ffffff");

  return rasterize(artworkOf(line), ARTWORK_SIDE * DENSITY);
}

/** O lado da arte dentro do azulejo do item: o azulejo inteiro, como na tela, porque o estilo Icons já
 *  desenha o ícone com folga dentro do próprio quadro. Eram 22 enquanto o Loops pedia recuo. */
const ARTWORK_SIDE = 32;

/** Uma imagem com a medida que ela ocupa na folha, em pixels da tela: é o caso da logo horizontal, que não é quadrada. */
export type PdfSizedImage = { image: PdfImage; width: number; height: number };

export type QuotePdfImages = {
  issuer: PdfImage;
  /** O banner da equipe no topo da folha (2026-12-07); nulo quando a equipe não tem banner ou ele não chega. */
  banner: PdfImage | null;
  /** A logo horizontal no lugar do nome; nula quando a equipe não tem, e aí a folha segue com o ícone e o nome. */
  horizontalLogo: PdfSizedImage | null;
  client: PdfImage;
  owner: PdfImage;
  /** O rosto de quem assina em círculo e grande, o selo da assinatura digital (2026-09-10). */
  signature: PdfImage;
  /** A arte de cada linha, pelo id dela. */
  lines: Record<string, PdfImage>;
};

/**
 * O lado do selo da assinatura, em pixels da folha: ele é quadrado **na altura do bloco de texto ao lado**
 * (pedido de 2026-09-10), e a conta é a das quatro linhas do registro na entrelinha apertada — três em
 * `caption2` (11px), o nome em `footnote` (13px) e o respiro de 4px antes da emissora, o que dá 59,2. A tela
 * faz a mesma conta em `--signature-seal`, e é este número que mantém as duas folhas iguais.
 *
 * **Inteiro, e não o valor exato da conta**: o lado é multiplicado pela densidade e entra no `resize` do
 * `sharp`, que só aceita pixel inteiro e recusa o resto com erro, o que derrubava a rota do PDF inteira e o
 * download acabava no toast de erro (relato de 2026-09-10). Meio pixel na folha não muda nada do desenho.
 */
export const SIGNATURE_SEAL = Math.round(11 * 1.2 * 3 + 13 * 1.2 + 4);

/** O banner no tamanho da faixa do topo da folha: a largura inteira dela e a altura do `--banner-height` da tela. */
export const BANNER_SIZE = { width: 832, height: 120 };

/** Onde o avatar da logo começa na folha, em pixels: o recuo de 32 mais o fio da moldura. */
const LOGO_LEFT = 32.6;

/**
 * O banner da equipe, cortado pelo meio como o `object-fit: cover` da tela e **já com o recorte do perfil em volta da
 * logo** (2026-12-07, a pedido: "o recorte igual temos no perfil"): máscara não existe no PDF, então o recorte é
 * apagado da própria imagem (`dest-out`), no mesmo desenho e na mesma posição da folha da tela, e o que aparece ali é
 * o papel. Sem banner, ou com ele fora do ar, a folha segue sem a faixa.
 */
async function bannerImage(url: string | null | undefined): Promise<PdfImage | null> {
  const photo = url ? await fetchImage(url) : null;
  if (!photo) return null;
  try {
    const density = 2;
    const notch = coverNotch(QUOTE_NOTCH);
    const cut = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(notch.width * density)}" height="${Math.round(notch.height * density)}" viewBox="0 0 ${notch.width} ${notch.height}"><path d="${notch.path}" fill="#000"/></svg>`,
    );
    const left = Math.round((LOGO_LEFT + QUOTE_NOTCH.photoRadius - notch.width / 2) * density);
    const top = BANNER_SIZE.height * density - Math.round(notch.height * density) + 1;
    const data = await photo
      .resize(BANNER_SIZE.width * density, BANNER_SIZE.height * density, { fit: "cover" })
      .ensureAlpha()
      .composite([{ input: cut, left, top, blend: "dest-out" }])
      .png()
      .toBuffer();
    return { data, format: "png" };
  } catch {
    return null;
  }
}

/** A caixa da logo horizontal na folha, a mesma do `.horizontalLogo` da tela: 2,25rem de altura e até 16rem de largura. */
const HORIZONTAL_LOGO_BOX = { width: 256, height: 36 };

/**
 * A logo horizontal na proporção dela, cabendo na caixa do cabeçalho sem corte e com a transparência guardada. Fora do
 * ar, ou num arquivo que o `sharp` não abre, a folha segue com o ícone e o nome.
 */
async function horizontalLogoImage(url: string | null | undefined): Promise<PdfSizedImage | null> {
  const photo = url ? await fetchImage(url) : null;
  if (!photo) return null;
  try {
    const meta = await photo.metadata();
    if (!meta.width || !meta.height) return null;

    const aspect = meta.width / meta.height;
    const width = Math.min(HORIZONTAL_LOGO_BOX.width, HORIZONTAL_LOGO_BOX.height * aspect);
    const height = width / aspect;
    const data = await photo
      .resize(Math.max(1, Math.round(width * DENSITY)), Math.max(1, Math.round(height * DENSITY)), { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    return { image: { data, format: "png" }, width, height };
  } catch {
    return null;
  }
}

/** Tudo que o documento desenha, resolvido antes de o PDF começar: o react-pdf monta a página de uma vez. */
export async function quotePdfImages(quote: Quote): Promise<QuotePdfImages> {
  /* Com banner, a logo fica redonda e sobe sobre ele, como na tela; sem banner, segue no canto de cartão. */
  /* O essencial e o compacto (2026-12-10) saem sem banner, e aí a logo fica no canto de cartão; só o essencial
     dispensa a arte dos itens. */
  const bannerUrl = quote.layout === "standard" || quote.layout === "summary" ? quote.issuer.bannerUrl : null;
  const round = Boolean(bannerUrl);
  const [issuer, banner, horizontalLogo, client, owner, signature, lines] = await Promise.all([
    avatarTile(quote.issuer.name, quote.issuer.logoUrl, 52, round ? 26 : iconButtonCornerRadius.lg, LOGO_RING),
    bannerImage(bannerUrl),
    horizontalLogoImage(quote.issuer.horizontalLogoUrl),
    avatarTile(quote.client.name, quote.client.avatarUrl, 36, iconButtonCornerRadius.sm),
    avatarTile(quote.owner.name, quote.owner.avatarUrl, 36, iconButtonCornerRadius.sm),
    /* O selo da assinatura é redondo, e não rounded: o raio é metade do lado, o que faz a superelipse do
       `roundedRectPath` fechar num círculo, como o `Avatar` de forma redonda faz na tela. Sem foto vale o mesmo
       rosto desenhado do avatar, como em todo lugar da casa. */
    avatarTile(quote.owner.name, quote.owner.avatarUrl, SIGNATURE_SEAL, SIGNATURE_SEAL / 2),
    Promise.all((quote.layout === "essential" ? [] : quote.lines).map(async (line) => [line.id, await lineTile(line)] as const)),
  ]);

  return { issuer, banner, horizontalLogo, client, owner, signature, lines: Object.fromEntries(lines) };
}
