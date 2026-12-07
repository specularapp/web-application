import { cookies } from "next/headers";
import { getAiUsageData } from "@/features/ai/queries";
import { AutomationsScreen } from "@/features/automations/components/automations-screen";
import { listAutomations, parseAutomationsQuery } from "@/features/automations/list";
import { getAutomations } from "@/features/automations/queries";
import { AUTOMATIONS_VIEW_COOKIE, parseAutomationsView } from "@/features/automations/view-cookie";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({
  title: "Automações",
  description: "Lembretes, cobranças automáticas e fluxos que rodam sozinhos",
  path: "/automacoes",
});

export default async function AutomationsPage({ searchParams }: PageProps<"/automacoes">) {
  const params = await searchParams;
  const query = parseAutomationsQuery({ busca: first(params.busca), situacao: first(params.situacao) });

  const [automations, ai, cookieStore] = await Promise.all([getAutomations(), getAiUsageData(), cookies()]);
  const view = parseAutomationsView(cookieStore.get(AUTOMATIONS_VIEW_COOKIE)?.value);

  return <AutomationsScreen page={listAutomations(automations, query)} query={query} ai={ai} view={view} />;
}
