import { cookies } from "next/headers";
import { getAiUsageData } from "@/features/ai/queries";
import { getMemberGoalsBlock } from "@/features/goals/queries";
import { TeamSettings } from "@/features/settings/components/team-settings";
import { getTeamSettings } from "@/features/settings/queries";
import { readTeamView, TEAM_VIEW_COOKIE } from "@/features/settings/team-view-cookie";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Equipe",
  description: "Quem está na equipe, o papel de cada um e os convites pendentes",
  path: "/configuracoes/equipe",
  noIndex: true,
});

export default async function TeamPage() {
  const [state, ai, cookieStore, goals] = await Promise.all([getTeamSettings(), getAiUsageData(), cookies(), getMemberGoalsBlock()]);
  return <TeamSettings {...state} ai={ai} now={new Date().toISOString()} view={readTeamView(cookieStore.get(TEAM_VIEW_COOKIE)?.value)} goals={goals.members} />;
}
