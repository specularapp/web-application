/**
 * O relógio da casa (2026-12-09): entrega o que venceu na fila do NPS e dispara as campanhas de e-mail agendadas, de
 * todas as equipes. A Vercel chama pelo `crons` do `vercel.json` com `Authorization: Bearer <CRON_SECRET>`; sem o
 * segredo configurado a rota fica fechada. As telas do NPS e do e-mail também esvaziam a fila da própria equipe ao
 * abrir, então um relógio diário basta para quem não abre a tela.
 */
import { timingSafeEqual } from "node:crypto";
import { processDueCampaigns } from "@/features/marketing/email-service";
import { processDueNpsSends } from "@/features/nps/service";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";

export const maxDuration = 300;

function authorized(header: string | null) {
  const secret = process.env.CRON_SECRET ? env.cron().CRON_SECRET : null;
  if (!secret || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"))) return Response.json({ error: "Não autorizado" }, { status: 401 });
  const admin = createAdminClient();
  await processDueNpsSends(admin);
  await processDueCampaigns(admin);
  return Response.json({ ok: true });
}
