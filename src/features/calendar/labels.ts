import type { BadgeTone } from "@/components/ui/badge";
import type { Icon } from "@/components/ui/icon";
import { BellIcon, CheckSquareIcon, MapPinIcon, PackageIcon, PhoneIcon, UsersThreeIcon } from "@/components/ui/icon";
import type { CalendarEvent, CalendarEventKind, CalendarEventStatus } from "./summary";

/** O tipo do compromisso: o nome, o glifo e o matiz com que a linha do tempo o pinta. */
export const kindLabels: Record<CalendarEventKind, { label: string; icon: Icon; hue: string }> = {
  meeting: { label: "Reunião", icon: UsersThreeIcon, hue: "var(--sys-blue)" },
  call: { label: "Ligação", icon: PhoneIcon, hue: "var(--sys-green)" },
  visit: { label: "Visita", icon: MapPinIcon, hue: "var(--sys-orange)" },
  delivery: { label: "Entrega", icon: PackageIcon, hue: "var(--sys-teal)" },
  task: { label: "Tarefa", icon: CheckSquareIcon, hue: "var(--sys-pink)" },
  reminder: { label: "Lembrete", icon: BellIcon, hue: "var(--sys-yellow)" },
};

export const statusLabels: Record<CalendarEventStatus, { label: string; tone: BadgeTone }> = {
  scheduled: { label: "Agendado", tone: "info" },
  done: { label: "Concluído", tone: "success" },
  canceled: { label: "Cancelado", tone: "neutral" },
};

/** A situação como a pessoa lê: o agendado que já foi confirmado com o contato aparece como Confirmado. */
export function statusOf(event: Pick<CalendarEvent, "status" | "confirmedAt">): { label: string; tone: BadgeTone } {
  return event.status === "scheduled" && event.confirmedAt ? { label: "Confirmado", tone: "success" } : statusLabels[event.status];
}
