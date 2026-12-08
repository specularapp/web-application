import { notFound } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { TeamProfileSettings } from "@/features/settings/components/team-profile-settings";
import { getTeamSettings } from "@/features/settings/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Equipe",
  description: "Nome, logo, capa e contato da equipe",
  path: "/configuracoes/perfil-da-equipe",
  noIndex: true,
});

// O perfil da equipe (2026-12-07), no desenho da conta. Server Component: lê e entrega; quem tem estado é a tela.
export default async function TeamProfilePage() {
  const [state, ai] = await Promise.all([getTeamSettings(), getAiUsageData()]);
  if (!state.team) notFound();

  return <TeamProfileSettings team={state.team} viewer={state.viewer} members={state.members} invites={state.invites} ai={ai} />;
}
