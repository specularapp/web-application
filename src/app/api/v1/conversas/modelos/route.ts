/** Os modelos aprovados do WhatsApp da equipe, pelo aplicativo (2026-12-07). */
import { inboxTemplates } from "@/features/inbox/service";
import { authorizeDomain } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "inbox-templates");
  if ("response" in auth) return auth.response;
  return Response.json({ templates: await inboxTemplates(createAdminClient(), auth.session.organizationId) });
}
