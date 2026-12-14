/* O que as imagens de compartilhamento dividem: a marca, a paleta e os contornos coloridos em volta dela. */

/** A marca da Specular, o mesmo desenho de `public/logotipo/specular-icon-black.svg`, num quadro de 148. */
export const BRAND_MARK =
  "M40.21 33.34L72.75 94.68A3.5 3.5 0 0 0 76.95 96.36L106 86.66A3.5 3.5 0 0 0 107.99 81.7L96.37 59.8L153.28 91.98L11.65 139.26A17.05 17.05 0 0 0 8.66 170.27L148.28 249.24A22.7 22.7 0 0 0 179.51 218.85L146.98 157.51A3.5 3.5 0 0 0 142.78 155.83L113.72 165.53A3.5 3.5 0 0 0 111.73 170.49L123.35 192.39L66.45 160.2L208.07 112.92A17.05 17.05 0 0 0 211.06 81.91L71.44 2.94A22.7 22.7 0 0 0 40.21 33.34Z";

/** A paleta das casas da colmeia da chamada final do site (`site-mocks.module.css`). */
export const SHARE_TONES = ["#ff7aa2", "#ff9f5a", "#ffd166", "#6fdd9c", "#5fd6e0", "#74a8ff", "#ff8577"];

export const svgSource = (source: string | Buffer) => `data:image/svg+xml;base64,${Buffer.from(source).toString("base64")}`;

const MARK_FRAME = 148;
const MARK_SCALE = 0.586859;

/* A marca com o centro em (x, y) e o lado pedido. Os atributos recebem a escala, para o traço sair na medida da tela. */
function brandMark(x: number, y: number, size: number, attributes: (scale: number) => string) {
  const scale = size / MARK_FRAME;
  return (
    `<g transform="translate(${(x - size / 2).toFixed(1)} ${(y - size / 2).toFixed(1)}) scale(${scale.toFixed(5)})">` +
    `<path transform="translate(9.528 0) scale(${MARK_SCALE})" d="${BRAND_MARK}" ${attributes(scale * MARK_SCALE)}/></g>`
  );
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/* A cor da linha já misturada com o fundo: as de fora perdem força sem depender de transparência. */
function blend(tone: string, canvas: string, strength: number) {
  const base = channels(canvas);
  return `rgb(${channels(tone).map((value, index) => Math.round(base[index] + (value - base[index]) * strength)).join(",")})`;
}

export type ContourField = {
  width: number;
  height: number;
  canvas: string;
  /** O centro e o lado da marca branca. */
  mark: { x: number; y: number; size: number };
  /** A distância de cada linha até a marca, de dentro para fora. */
  offsets: number[];
  line: number;
  /** A faixa horizontal em que as linhas somem, do lado do texto: totalmente apagadas em `from`, inteiras em `to`. */
  fade?: { from: number; to: number };
};

/**
 * Os contornos coloridos em volta da marca (2026-12-13, a pedido, sobre a capa do LinkedIn: "a logo branca mas os
 * raios coloridos, cada linha uma cor"). Cada linha é o traço largo da marca na cor dela, coberto por um traço um
 * pouco mais fino na cor do fundo: assim todas correm paralelas à marca e nenhuma cruza a outra.
 */
export function contourField({ width, height, canvas, mark, offsets, line, fade }: ContourField) {
  const rings = offsets
    .map((offset, index) => {
      const tone = blend(SHARE_TONES[index % SHARE_TONES.length], canvas, Math.max(0.42, 1 - index * 0.07));
      const stroke = (color: string, size: number) => (scale: number) => `fill="${color}" stroke="${color}" stroke-width="${(size / scale).toFixed(2)}" stroke-linejoin="round"`;
      return brandMark(mark.x, mark.y, mark.size, stroke(tone, 2 * offset + line)) + brandMark(mark.x, mark.y, mark.size, stroke(canvas, 2 * offset - line));
    })
    .reverse()
    .join("");

  const veil = fade
    ? `<defs><linearGradient id="veil" x1="${fade.from}" y1="0" x2="${fade.to}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${canvas}" stop-opacity="1"/><stop offset="1" stop-color="${canvas}" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#veil)"/>`
    : "";

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="100%" height="100%" fill="${canvas}"/>${rings}${veil}${brandMark(mark.x, mark.y, mark.size, () => `fill="#ffffff"`)}</svg>`
  );
}
