import { cookies } from "next/headers";
import { getAiUsageData } from "@/features/ai/queries";
import { FlowsScreen } from "@/features/marketing/components/flows-screen";
import { FLOWS_VIEW_COOKIE, parseFlowsView } from "@/features/marketing/flows-view-cookie";
import { getFlows } from "@/features/marketing/flow-queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Fluxos",
  description: "Fluxos de conversa automáticos no Instagram, no WhatsApp e no e-mail",
  path: "/marketing/fluxos",
  noIndex: true,
});

export default async function FlowsPage() {
  const [ai, cookieStore, flows] = await Promise.all([getAiUsageData(), cookies(), getFlows()]);
  const view = parseFlowsView(cookieStore.get(FLOWS_VIEW_COOKIE)?.value);

  return <FlowsScreen flows={flows} ai={ai} view={view} />;
}
