import { getAiUsageData } from "@/features/ai/queries";
import { CalendarScreen } from "@/features/calendar/components/calendar-screen";
import { parseCalendarQuery } from "@/features/calendar/list";
import { getCalendarScreenData } from "@/features/calendar/queries";
import { createMetadata } from "@/lib/metadata";
import { houseDay } from "@/lib/utils/day";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({
  title: "Agenda",
  description: "Compromissos do dia, hora a hora, seus e da equipe",
  path: "/agenda",
});

export default async function CalendarPage({ searchParams }: PageProps<"/agenda">) {
  const params = await searchParams;
  const today = houseDay();
  const query = parseCalendarQuery({ de: first(params.de), dia: first(params.dia), pessoa: first(params.pessoa), compromisso: first(params.compromisso) }, today);

  const [data, ai] = await Promise.all([getCalendarScreenData(query), getAiUsageData()]);

  return <CalendarScreen {...data} ai={ai} query={query} today={today} />;
}
