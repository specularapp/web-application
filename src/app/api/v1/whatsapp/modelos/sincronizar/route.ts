/** Traz da Meta a decisão de cada modelo e os modelos feitos direto lá. */
import { syncTemplates } from "@/features/whatsapp/service";
import { authorizeDomain, fromResult } from "@/lib/api/domain";
import { createAdminClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "whatsapp-template-sync");
  if ("response" in auth) return auth.response;
  return fromResult(await syncTemplates(auth.session.supabase, createAdminClient(), auth.session.organizationId));
}
