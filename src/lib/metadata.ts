import type { Metadata } from "next";

const isProduction = process.env.NODE_ENV === "production";
const localUrl = "http://localhost:3000";
const productionUrl = "https://app.specular.com.br";

/** Endereço da máquina de quem desenvolve: nunca vale como endereço do site em produção. */
const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?/i.test(url);

/**
 * O endereço do site, de onde saem os links compartilhados (o do orçamento, o do convite), os retornos do
 * login e os metadados. Em produção o valor configurado só vale se não for local: o `.env` de
 * desenvolvimento traz `http://localhost:3000`, e um build feito com ele presente gravava esse endereço
 * dentro do pacote, então em produção todo link e todo retorno de login caíam no localhost (relato de
 * 2026-09-10). Sem valor bom, entra o endereço que a Vercel dá ao deploy (o de produção, ou o do preview),
 * e por último o domínio do produto. Em desenvolvimento vale o configurado ou o local.
 */
function resolveSiteUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (!isProduction) return configured ?? localUrl;
  if (configured && !isLocal(configured)) return configured.replace(/\/$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  return vercel ? `https://${vercel}` : productionUrl;
}

export const siteConfig = {
  name: "Specular",
  description:
    "Gestão completa para freelancers e agências: CRM, orçamentos, contratos, cobrança, projetos e portfólio em um só lugar",
  locale: "pt_BR",
  hosts: { app: "app.specular.com.br", site: "www.specular.com.br" },
  url: resolveSiteUrl(),
  themeColor: { light: "#ffffff", dark: "#000000", brand: "#007aff" },
} as const;

/* A imagem de compartilhamento (`app/opengraph-image.tsx`), dita em cada página. O Next só põe a imagem do arquivo
   sozinho quando a página não declara `openGraph`; como toda página daqui declara, o `openGraph` dela trocava o da
   raiz inteiro e o `og:image` sumia (achado em 2026-12-11, ao conferir a imagem nova em produção: nenhuma rede a
   mostrava). O `v` muda quando o desenho muda, para as redes buscarem a imagem de novo. */
const SHARE_IMAGE_PATH = "/opengraph-image?v=20261211";
const shareImage = (url: string) => ({ url, width: 1200, height: 630, alt: siteConfig.name, type: "image/png" });

type PageMetadataInput = {
  title: string;
  description: string;
  path?: string;
  noIndex?: boolean;
  absoluteTitle?: boolean;
  /** A rota tem o próprio `opengraph-image`: a página não declara imagem, porque declarar trocaria a do arquivo pela geral. */
  ownImage?: boolean;
};

export function createMetadata({
  title,
  description,
  path,
  noIndex = false,
  absoluteTitle = false,
  ownImage = false,
}: PageMetadataInput): Metadata {
  const url = path ? `${siteConfig.url}${path === "/" ? "" : path}` || siteConfig.url : undefined;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(url && { alternates: { canonical: url } }),
    openGraph: {
      title,
      description,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      type: "website",
      ...(!ownImage && { images: [shareImage(SHARE_IMAGE_PATH)] }),
      ...(url && { url }),
    },
    twitter: { card: "summary_large_image", title, description, ...(!ownImage && { images: [SHARE_IMAGE_PATH] }) },
    ...(noIndex && { robots: { index: false, follow: false } }),
  };
}

/** Páginas do site público (www): o canônico e o Open Graph apontam para o site, e não para o aplicativo. */
export function createSiteMetadata({ title, description, path, absoluteTitle = false }: { title: string; description: string; path: string; absoluteTitle?: boolean }): Metadata {
  const base = createMetadata({ title, description, absoluteTitle });
  const url = `https://${siteConfig.hosts.site}${path === "/" ? "" : path}`;
  /* No site a imagem é pedida ao próprio site (www), e não ao aplicativo, que é a base dos endereços relativos. */
  const image = `https://${siteConfig.hosts.site}${SHARE_IMAGE_PATH}`;
  return { ...base, alternates: { canonical: url }, openGraph: { ...base.openGraph, url, images: [shareImage(image)] }, twitter: { ...base.twitter, images: [image] } };
}
