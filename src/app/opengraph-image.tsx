import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteConfig } from "@/lib/metadata";
import { BRAND_MARK as MARK, SHARE_TONES as TONES, svgSource } from "@/lib/share-image";

export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* A chamada é a frase da descrição antes dos dois pontos. */
const [headline] = siteConfig.description.split(": ");

/* O fundo do site público e a tinta da marca dentro de cada casa. A paleta das casas vem de `lib/share-image.ts`. */
const CANVAS = "#1a1a1b";
const INK = "#131316";

/**
 * A colmeia de fundo, desenhada em SVG: as mesmas casas da chamada final do site (hexágonos de canto redondo, em
 * cor sólida, com a marca no meio), encaixadas, com um recorte no centro para a logo. O recorte é das próprias
 * casas: as que caem dentro da elipse do meio não são desenhadas. A cor de cada casa sai de uma conta fixa com a
 * fileira e a coluna, então a imagem é sempre a mesma.
 */
function honeycomb() {
  const width = 138;
  const height = width * 1.1547;
  const gap = 9;
  const stepX = width + gap;
  const stepY = height * 0.75 + gap;
  const points = [
    [0.5, 0.07],
    [0.93, 0.277],
    [0.93, 0.723],
    [0.5, 0.93],
    [0.07, 0.723],
    [0.07, 0.277],
  ]
    .map(([x, y]) => `${(x * width).toFixed(1)},${(y * height).toFixed(1)}`)
    .join(" ");
  const markSize = width * 0.38;
  const markScale = markSize / 148;

  const cells: string[] = [];
  for (let row = -1; row < 6; row += 1) {
    for (let column = -1; column < 9; column += 1) {
      const x = column * stepX + (row % 2 === 0 ? 0 : stepX / 2) + 4;
      const y = row * stepY + 34;
      const centerX = x + width / 2 - size.width / 2;
      const centerY = y + height / 2 - size.height / 2;
      /* O recorte: as casas do meio dão lugar à logo. */
      if ((centerX / 480) ** 2 + (centerY / 232) ** 2 < 1) continue;
      const tone = TONES[(((row + 1) * 3 + (column + 1) * 5 + Math.floor((column + 1) / 3)) % TONES.length + TONES.length) % TONES.length];
      cells.push(
        `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">` +
          `<polygon points="${points}" fill="${tone}" stroke="${tone}" stroke-width="${(width * 0.13).toFixed(1)}" stroke-linejoin="round"/>` +
          `<g transform="translate(${((width - markSize) / 2).toFixed(1)} ${((height - markSize) / 2).toFixed(1)}) scale(${markScale.toFixed(4)})">` +
          `<path transform="translate(9.528 0) scale(0.586859)" d="${MARK}" fill="${INK}"/>` +
          `</g></g>`,
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}"><rect width="100%" height="100%" fill="${CANVAS}"/>${cells.join("")}</svg>`;
}

/**
 * A imagem de compartilhamento (2026-12-11, refeita a pedido: "uma imagem ... bem legal da Specular, focando na
 * logo"): a colmeia colorida do site em volta e, no recorte do meio, o logotipo grande, a chamada e o endereço. É a
 * que o WhatsApp, a Meta, o LinkedIn, o X e os outros mostram quando o link é colado. Quem a cita em cada página
 * é `createMetadata`, em `lib/metadata.ts` (`og:image` e `twitter:image`).
 */
export default async function OpenGraphImage() {
  const [logo, regular, medium] = await Promise.all([
    readFile(join(process.cwd(), "public/logotipo/specular-logotipo-white.svg")),
    readFile(join(process.cwd(), "public/fonts/inter/Inter-Regular.ttf")),
    readFile(join(process.cwd(), "public/fonts/inter/Inter-Medium.ttf")),
  ]);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: CANVAS, color: "#ffffff", fontFamily: "Inter" }}>
        <img src={svgSource(honeycomb())} width={size.width} height={size.height} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <img src={svgSource(logo)} width={500} height={114} alt="" />
          <div style={{ marginTop: 34, maxWidth: 820, fontSize: 31, fontWeight: 500, lineHeight: 1.3, letterSpacing: -0.6, textAlign: "center", color: "#c7c7cc" }}>{headline}</div>
          <div style={{ marginTop: 30, display: "flex", padding: "9px 22px", fontSize: 21, color: "#8e8e93", border: "1.5px solid #3a3a3c", borderRadius: 999 }}>{siteConfig.hosts.site}</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
