import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteConfig } from "@/lib/metadata";

export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const asset = (path: string) => readFile(join(process.cwd(), path));
const svgSource = (file: Buffer) => `data:image/svg+xml;base64,${file.toString("base64")}`;

/* A chamada é a frase da descrição antes dos dois pontos, e o detalhe é o que vem depois. */
const [headline, detail] = siteConfig.description.split(": ");

export default async function OpenGraphImage() {
  const [logo, mark, regular, semibold] = await Promise.all([
    asset("public/logotipo/specular-logotipo-white.svg"),
    asset("public/logotipo/specular-icon-white.svg"),
    asset("public/fonts/inter/Inter-Regular.ttf"),
    asset("public/fonts/inter/Inter-SemiBold.ttf"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          backgroundColor: siteConfig.themeColor.dark,
          backgroundImage: "radial-gradient(circle at 80% 40%, #1c1c1e 0%, #000000 60%)",
          color: siteConfig.themeColor.light,
          fontFamily: "Inter",
        }}
      >
        <img
          src={svgSource(mark)}
          width={780}
          height={780}
          alt=""
          style={{ position: "absolute", right: -250, top: -75, opacity: 0.08 }}
        />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 96px", width: 860 }}>
          <img src={svgSource(logo)} width={281} height={64} alt="" />
          <div style={{ marginTop: 56, fontSize: 60, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1.8 }}>
            {headline}
          </div>
          {detail && (
            <div style={{ marginTop: 24, fontSize: 30, lineHeight: 1.35, color: "#a1a1a6", maxWidth: 680 }}>{detail}</div>
          )}
        </div>
        <div
          style={{
            position: "absolute",
            left: 96,
            bottom: 64,
            display: "flex",
            alignItems: "center",
            fontSize: 22,
            color: "#6e6e73",
            letterSpacing: 0.4,
          }}
        >
          <div style={{ width: 40, height: 2, marginRight: 16, backgroundColor: "#3a3a3c" }} />
          {siteConfig.hosts.site}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Inter", data: regular, weight: 400, style: "normal" },
        { name: "Inter", data: semibold, weight: 600, style: "normal" },
      ],
    },
  );
}
