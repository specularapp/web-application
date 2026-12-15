"use server";

import { firstIssue, guardAction, revalidateDomain } from "@/features/organizations/context";
import { cacheTags } from "@/lib/cache/tags";
import { calendarEventIdSchema, calendarEventStatusSchema, calendarRangeSchema, createCalendarEventSchema, updateCalendarEventSchema } from "./schemas";
import { confirmCalendarEvent, createCalendarEvent, deleteCalendarEvent, listCalendarEvents, setCalendarEventStatus, updateCalendarEvent } from "./service";

export async function createCalendarEventAction(input: unknown) {
  const guard = await guardAction("calendar-create");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = createCalendarEventSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await createCalendarEvent(guard.context.supabase, guard.context.organizationId, guard.context.user.id, parsed.data);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.calendar]);
  return { ok: true as const, event: result.data };
}

export async function updateCalendarEventAction(input: unknown) {
  const guard = await guardAction("calendar-update");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = updateCalendarEventSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await updateCalendarEvent(guard.context.supabase, guard.context.organizationId, parsed.data);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.calendar]);
  return { ok: true as const, event: result.data };
}

export async function setCalendarEventStatusAction(input: unknown) {
  const guard = await guardAction("calendar-status");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = calendarEventStatusSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await setCalendarEventStatus(guard.context.supabase, guard.context.organizationId, parsed.data.id, parsed.data.status);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.calendar]);
  return { ok: true as const, event: result.data };
}

export async function confirmCalendarEventAction(input: unknown) {
  const guard = await guardAction("calendar-confirm");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = calendarEventIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await confirmCalendarEvent(guard.context.supabase, guard.context.organizationId, parsed.data.id);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.calendar]);
  return { ok: true as const, event: result.data };
}

export async function deleteCalendarEventAction(input: unknown) {
  const guard = await guardAction("calendar-delete");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = calendarEventIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  const result = await deleteCalendarEvent(guard.context.supabase, guard.context.organizationId, parsed.data.id);
  if (!result.ok) return { ok: false as const, error: result.error };
  await revalidateDomain(guard.context.organizationId, [cacheTags.calendar]);
  return { ok: true as const, id: result.data.id };
}

/** Os compromissos de uma janela de dias, para quem agenda de fora da agenda ver o que já está ocupado. */
export async function listCalendarEventsAction(input: unknown) {
  const guard = await guardAction("calendar-read");
  if (!guard.ok) return { ok: false as const, error: guard.error };
  const parsed = calendarRangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, ...firstIssue(parsed.error) };
  return { ok: true as const, events: await listCalendarEvents(guard.context.supabase, guard.context.organizationId, parsed.data.from, parsed.data.to) };
}
