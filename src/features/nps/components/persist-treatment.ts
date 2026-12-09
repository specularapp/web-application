"use client";

import { callAction } from "@/lib/action";
import { addTreatmentEventAction, setTreatmentOwnerAction, setTreatmentStatusAction } from "../actions";
import type { Treatment } from "../types";

/**
 * Grava a mudança que a tela acabou de fazer numa tratativa. Cada gesto (`treatments.ts`) devolve a tratativa nova
 * com um evento a mais no fim da linha do tempo, e é esse evento que diz o que mudou: contato ou nota, situação ou
 * responsável. A tela mostra na hora e o servidor confirma; se ele recusar, a tela volta ao que era.
 */
export async function persistTreatment(previous: Treatment, next: Treatment): Promise<{ ok: true } | { ok: false; error: string }> {
  const event = next.events[next.events.length - 1];
  if (!event || next.events.length === previous.events.length) return { ok: true };

  const result =
    event.kind === "note" || event.kind === "contact"
      ? await callAction(addTreatmentEventAction({ id: next.id, kind: event.kind, text: event.text }))
      : event.kind === "owner"
        ? await callAction(setTreatmentOwnerAction({ id: next.id, ownerId: next.ownerId }))
        : await callAction(setTreatmentStatusAction({ id: next.id, status: next.status, recovered: next.recovered }));

  return result.ok ? { ok: true } : { ok: false, error: result.error };
}
