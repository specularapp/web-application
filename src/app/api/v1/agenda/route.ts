/**
 * A agenda para o aplicativo: listar uma janela de dias e marcar um compromisso. Mesma regra da web, pelo mesmo
 * `service.ts`; aqui só muda a casca, que autentica por Bearer em vez de sessão em cookie.
 */
import { calendarRangeSchema, createCalendarEventSchema } from "@/features/calendar/schemas";
import { createCalendarEvent, listCalendarEvents } from "@/features/calendar/service";
import { authorizeDomain, fromMutation, readPayload } from "@/lib/api/domain";

export async function GET(request: Request) {
  const auth = await authorizeDomain(request, "calendar-read");
  if ("response" in auth) return auth.response;

  const params = new URL(request.url).searchParams;
  const range = calendarRangeSchema.safeParse({ from: params.get("de"), to: params.get("ate") });
  if (!range.success) return Response.json({ error: "Informe a janela em `de` e `ate`, com até 62 dias." }, { status: 400 });

  return Response.json(await listCalendarEvents(auth.session.supabase, auth.session.organizationId, range.data.from, range.data.to));
}

export async function POST(request: Request) {
  const auth = await authorizeDomain(request, "calendar-create");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, createCalendarEventSchema);
  if ("response" in body) return body.response;

  return fromMutation(await createCalendarEvent(auth.session.supabase, auth.session.organizationId, auth.session.userId, body.data), auth.session.organizationId, ["calendar"]);
}
