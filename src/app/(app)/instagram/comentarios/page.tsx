import { CommentsScreen } from "@/features/instagram/components/comments-screen";
import { getDemoInstagramComments, getInstagramComments } from "@/features/instagram/queries";
import { isHomologation } from "@/lib/env";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Comentários do Instagram",
  description: "Os comentários das publicações e das lives do Instagram da equipe, com resposta pública e privada",
  path: "/instagram/comentarios",
  noIndex: true,
});

export default async function InstagramCommentsPage({ searchParams }: { searchParams: Promise<{ midia?: string }> }) {
  const { midia } = await searchParams;
  const data = await getInstagramComments(midia);
  /* Sem o Instagram conectado, o ambiente local e o de homologação mostram comentários de exemplo, que moram só na tela. */
  const demo = !data.connected && isHomologation();
  return <CommentsScreen data={demo ? getDemoInstagramComments(midia) : data} demo={demo} />;
}
