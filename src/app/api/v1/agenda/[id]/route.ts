/**
 * Um compromisso da agenda para o aplicativo: ler, editar (ou reagendar), mudar a situação e excluir. O corpo do
 * PATCH com `status` conclui, cancela ou reabre; com `confirmed: true`, marca como confirmado com o contato; sem os
 * dois, grava os campos enviados.
 */
import { calendarEventConfirmSchema, calendarEventStatusSchema, updateCalendarEventSchema } from "@/features/calendar/schemas";
import { confirmCalendarEvent, deleteCalendarEvent, getCalendarEvent, setCalendarEventStatus, updateCalendarEvent } from "@/features/calendar/service";
import { authorizeDomain, fromMutation } from "@/lib/api/domain";
import { invalidPayload, readJson } from "@/lib/api/v1";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "calendar-read");
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const event = await getCalendarEvent(auth.session.supabase, auth.session.organizationId, id);
  if (!event) return Response.json({ error: "Compromisso não encontrado" }, { status: 404 });

  return Response.json(event);
}

export async function PATCH(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "calendar-update");
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const payload = { ...((await readJson(request)) as object | null), id };

  const status = calendarEventStatusSchema.safeParse(payload);
  if (status.success) {
    return fromMutation(await setCalendarEventStatus(auth.session.supabase, auth.session.organizationId, id, status.data.status), auth.session.organizationId, ["calendar"]);
  }

  const confirm = calendarEventConfirmSchema.safeParse(payload);
  if (confirm.success) {
    return fromMutation(await confirmCalendarEvent(auth.session.supabase, auth.session.organizationId, id), auth.session.organizationId, ["calendar"]);
  }

  const update = updateCalendarEventSchema.safeParse(payload);
  if (!update.success) return invalidPayload();

  return fromMutation(await updateCalendarEvent(auth.session.supabase, auth.session.organizationId, update.data), auth.session.organizationId, ["calendar"]);
}

export async function DELETE(request: Request, { params }: Context) {
  const auth = await authorizeDomain(request, "calendar-delete");
  if ("response" in auth) return auth.response;

  const { id } = await params;
  return fromMutation(await deleteCalendarEvent(auth.session.supabase, auth.session.organizationId, id), auth.session.organizationId, ["calendar"]);
}
