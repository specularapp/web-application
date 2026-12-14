import { CommentsScreen } from "@/features/instagram/components/comments-screen";
import { getInstagramComments } from "@/features/instagram/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Comentários do Instagram",
  description: "Os comentários das publicações e das lives do Instagram da equipe, com resposta pública e privada",
  path: "/instagram/comentarios",
  noIndex: true,
});

export default async function InstagramCommentsPage({ searchParams }: { searchParams: Promise<{ midia?: string }> }) {
  const { midia } = await searchParams;
  return <CommentsScreen data={await getInstagramComments(midia)} />;
}
