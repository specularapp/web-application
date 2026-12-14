import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { createAdminClient } from "@/lib/supabase/server";
import { isInstagramId, loadInstagramComments } from "./service";
import type { CommentsData } from "./types";

/** A tela de comentários da equipe em vigor: as publicações, as lives no ar e os comentários da publicação pedida. */
export async function getInstagramComments(mediaId: string | undefined): Promise<CommentsData> {
  const { organizationId } = await requireOrganization("/instagram/comentarios");
  return loadInstagramComments(createAdminClient(), organizationId, mediaId && isInstagramId(mediaId) ? mediaId : null);
}
