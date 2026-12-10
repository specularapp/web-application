import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/metadata";

/*
 * O app salvo na tela inicial (2026-12-09, a pedido: "quando eu salvo na tela inicial ele não está puxando a logo").
 * O Android pede PNG de 192 e 512 e um maskable com o S dentro da área segura; o SVG fica para quem aceita. O fundo
 * e a cor do tema são pretos, como o padrão escuro do produto, então a abertura não pisca branco.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: siteConfig.themeColor.dark,
    theme_color: siteConfig.themeColor.dark,
    lang: "pt-BR",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
