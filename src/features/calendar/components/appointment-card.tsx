"use client";

import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarBlankIcon, CheckIcon } from "@/components/ui/icon";
import { ConversationCard, ConversationCardPeople } from "@/features/inbox/components/conversation-card";
import { kindLabels, statusOf } from "../labels";
import { agendaHref, cardDayLabel, cardTimeLabel } from "../share";
import { eventPeople, type CalendarEvent } from "../summary";

const FACES = 3;
const firstName = (name: string) => name.split(" ")[0] ?? name;
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type AppointmentCardProps = {
  event: CalendarEvent;
  /** A equipe, para o cartão mostrar quem vai. */
  team: { id: string; name: string }[];
  /** Confirma o compromisso com o contato; sem isto, o cartão só leva à agenda. */
  onConfirm?: () => void;
  /** A confirmação está sendo gravada: o botão espera. */
  confirming?: boolean;
};

/**
 * O compromisso marcado de dentro de uma conversa, no lugar em que foi marcado: o que é, quando, quem vai e o
 * caminho para a agenda. O cartão é só da equipe. Confirmar marca o compromisso como confirmado e manda a frase de
 * confirmação ao contato pela conversa; depois disso o botão some e a etiqueta diz Confirmado.
 */
export function AppointmentCard({ event, team, onConfirm, confirming = false }: AppointmentCardProps) {
  const kind = kindLabels[event.kind];
  const status = statusOf(event);
  const people = eventPeople(event).flatMap((id) => team.find((person) => person.id === id) ?? []);
  const confirmable = event.status === "scheduled" && !event.confirmedAt && onConfirm;

  return (
    <ConversationCard
      label={`${kind.label} agendada: ${event.title}`}
      icon={kind.icon}
      hue={kind.hue}
      heading={`${kind.label} na agenda`}
      subtitle={event.title}
      badge={
        <Badge tone={status.tone} size="sm">
          {status.label}
        </Badge>
      }
      headline={capitalized(cardDayLabel(event))}
      detail={cardTimeLabel(event)}
      single={!confirmable}
      actions={
        <>
          {/* Os dois em pílula, na mesma altura e na mesma largura: muda só o peso, contorno e cheio. */}
          <Button variant="outline" size="sm" radius="full" fullWidth iconStart={<CalendarBlankIcon />} href={agendaHref(event)}>
            Abrir na agenda
          </Button>
          {confirmable && (
            <Button size="sm" radius="full" fullWidth iconStart={<CheckIcon weight="bold" />} loading={confirming} onClick={onConfirm}>
              Confirmar
            </Button>
          )}
        </>
      }
    >
      {people.length > 0 && (
        <ConversationCardPeople>
          <AvatarGroup aria-hidden="true">
            {people.slice(0, FACES).map((person) => (
              <Avatar key={person.id} name={person.name} seed={person.id} size="xs" />
            ))}
          </AvatarGroup>
          <span>{people.length === 1 ? firstName(people[0].name) : `${firstName(people[0].name)} e mais ${people.length - 1}`}</span>
        </ConversationCardPeople>
      )}
    </ConversationCard>
  );
}
