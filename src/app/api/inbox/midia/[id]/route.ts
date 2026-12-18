/**
 * A foto, o vídeo, o áudio ou o arquivo de uma mensagem recebida (2026-12-18), para a conversa mostrar. Só para quem
 * está na equipe da conversa: a regra mora em `readInboxMedia`.
 */
import { readInboxMedia } from "@/features/inbox/service";
import { getOrganizationContext } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Não encontrado", { status: 404 });
  const context = await getOrganizationContext();
  if (!context) return new Response("Não autorizado", { status: 401 });
  const media = await readInboxMedia(context.supabase, createAdminClient(), context.organizationId, id);
  if (!media.ok) return new Response(media.status === 404 ? "Não encontrado" : "A Meta não entregou o arquivo", { status: media.status });
  return new Response(media.body, { headers: { "Content-Type": media.type, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
}
