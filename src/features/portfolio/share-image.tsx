import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { isStoredImage } from "@/lib/images/stored";
import { siteConfig } from "@/lib/metadata";
import { contourField, svgSource } from "@/lib/share-image";
import { loadPublicPortfolio } from "./public";

export const PORTFOLIO_SHARE_SIZE = { width: 1200, height: 630 };

const CANVAS = "#131314";
const PHOTO = 112;

/** Quanto a foto tem para chegar antes de a imagem seguir com a inicial no lugar. */
const PHOTO_TIMEOUT = 3000;

/* A foto que a conta herda do login, nos mesmos endereços que o `next.config.ts` libera para a tela. */
const LOGIN_PHOTO_HOSTS = new Set(["avatars.githubusercontent.com", "lh3.googleusercontent.com"]);

function isKnownPhoto(url: string) {
  if (isStoredImage(url)) return true;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && LOGIN_PHOTO_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

/* A foto da conta, redonda no desenho. Só a do nosso armazenamento e a do login são buscadas, e ela passa pelo
   `sharp` para chegar em PNG: o desenhista da imagem não lê todos os formatos que o armazenamento guarda. */
async function photoSource(url: string | null) {
  if (!url || !isKnownPhoto(url)) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(PHOTO_TIMEOUT) });
    if (!response.ok) return null;
    const data = await sharp(Buffer.from(await response.arrayBuffer())).resize(PHOTO * 2, PHOTO * 2, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${data.toString("base64")}`;
  } catch {
    return null;
  }
}

/* O endereço escrito na imagem: o domínio próprio quando a vitrine é visitada por ele, ou o da casa com o da pessoa. */
const addressOf = (slug: string) => (slug.includes(".") ? slug : `${new URL(siteConfig.url).host}/p/${slug}`);

/**
 * A imagem que as redes mostram ao lado do link do portfólio (2026-12-13, a pedido: "faça uma versão dessa dinâmica
 * para compartilhar o portfólio de cada usuário"): a foto, "Portfólio", o nome e o título de quem é dono, o endereço embaixo e, à
 * direita, a marca branca com os contornos coloridos. Sem portfólio nesse endereço, fica só o desenho com "Portfólio".
 */
export async function portfolioShareImage(slug: string) {
  const { width, height } = PORTFOLIO_SHARE_SIZE;
  const portfolio = await loadPublicPortfolio(slug);
  const owner = portfolio?.owner ?? null;
  const name = owner ? owner.name || `@${owner.slug}` : "Portfólio";

  const [photo, regular, medium] = await Promise.all([
    photoSource(owner?.avatarUrl ?? null),
    readFile(join(process.cwd(), "public/fonts/inter/Inter-Regular.ttf")),
    readFile(join(process.cwd(), "public/fonts/inter/Inter-Medium.ttf")),
  ]);

  const field = contourField({
    width,
    height,
    canvas: CANVAS,
    mark: { x: 930, y: 315, size: 150 },
    offsets: [34, 72, 114, 160, 210, 264, 322, 384, 450],
    line: 2.6,
    fade: { from: 580, to: 770 },
  });

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", backgroundColor: CANVAS, color: "#ffffff", fontFamily: "Inter" }}>
        <img src={svgSource(field)} width={width} height={height} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ position: "absolute", left: 80, top: 72, bottom: 72, width: 500, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          {!owner ? (
            <div style={{ height: PHOTO }} />
          ) : photo ? (
            <img src={photo} width={PHOTO} height={PHOTO} alt="" style={{ borderRadius: PHOTO }} />
          ) : (
            <div style={{ width: PHOTO, height: PHOTO, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: PHOTO, backgroundColor: "#ffffff", color: CANVAS, fontSize: 48, fontWeight: 500 }}>
              {name.replace(/^@/, "").charAt(0).toUpperCase()}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column" }}>
            {owner ? <div style={{ marginBottom: 14, fontSize: 26, letterSpacing: -0.2, color: "#8e8e93" }}>Portfólio</div> : null}
            <div style={{ display: "block", lineClamp: 2, fontSize: 64, fontWeight: 500, lineHeight: 1.08, letterSpacing: -2 }}>{name}</div>
            {owner?.headline ? <div style={{ display: "block", lineClamp: 2, marginTop: 18, fontSize: 30, lineHeight: 1.3, letterSpacing: -0.4, color: "#c7c7cc" }}>{owner.headline}</div> : null}
          </div>
          <div style={{ fontSize: 24, letterSpacing: -0.2, color: "#8e8e93" }}>{owner ? addressOf(slug.trim().toLowerCase()) : new URL(siteConfig.url).host}</div>
        </div>
      </div>
    ),
    {
      ...PORTFOLIO_SHARE_SIZE,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
