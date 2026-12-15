import { GoalsScreen } from "@/features/goals/components/goals-screen";
import { getGoalsPage } from "@/features/goals/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Metas",
  description: "A meta do mês da equipe e de cada colaborador, com o faturado, a venda e a comissão de cada um",
  path: "/metas",
  noIndex: true,
});

export default async function GoalsPage() {
  const data = await getGoalsPage();
  return <GoalsScreen {...data} />;
}
