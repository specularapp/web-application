import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { listTeamMembers } from "@/features/organizations/service";
import type { CalendarQuery } from "./list";
import { listCalendarClients, listCalendarEvents } from "./service";
import { STRIP_DAYS, shiftDay, type CalendarClient, type CalendarEvent, type CalendarPerson } from "./summary";

export type CalendarScreenData = {
  events: CalendarEvent[];
  team: CalendarPerson[];
  viewer: CalendarPerson;
  clients: CalendarClient[];
};

/**
 * O que a agenda precisa de uma vez: os compromissos da faixa de dias, da equipe inteira, a equipe e os
 * clientes. Trocar de dia ou de pessoa dentro da faixa é conta da tela, sem nova ida ao banco.
 */
export async function getCalendarScreenData(query: CalendarQuery, next = "/agenda"): Promise<CalendarScreenData> {
  const { supabase, organizationId, user } = await requireOrganization(next);
  const [events, members, clients] = await Promise.all([
    listCalendarEvents(supabase, organizationId, query.start, shiftDay(query.start, STRIP_DAYS - 1)),
    listTeamMembers(supabase, organizationId),
    listCalendarClients(supabase, organizationId),
  ]);

  const team = members.map((member) => ({ id: member.userId, name: member.name || member.email || "Equipe", avatarUrl: member.avatarUrl }));

  return {
    events,
    team,
    viewer: team.find((person) => person.id === user.id) ?? { id: user.id, name: "Você", avatarUrl: null },
    clients,
  };
}
