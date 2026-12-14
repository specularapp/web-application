import { PORTFOLIO_SHARE_SIZE, portfolioShareImage } from "@/features/portfolio/share-image";

export const alt = "Portfólio";
export const size = PORTFOLIO_SHARE_SIZE;
export const contentType = "image/png";

// A imagem que as redes mostram ao lado do link do portfólio e de cada projeto dele.
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return portfolioShareImage(slug);
}
