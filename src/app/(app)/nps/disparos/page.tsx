import { getAiUsageData } from "@/features/ai/queries";
import { DispatchBoard } from "@/features/nps/components/dispatch-board";
import { NpsScreen } from "@/features/nps/components/nps-screen";
import { getSurveyBrand } from "@/features/nps/queries";
import { npsSample } from "@/features/nps/sample";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Disparos do NPS",
  description: "As regras que enviam a pesquisa sozinhas depois de cada projeto",
  path: "/nps/disparos",
  noIndex: true,
});

export default async function NpsDispatchPage() {
  const [ai, sender] = await Promise.all([getAiUsageData(), getSurveyBrand("/nps/disparos")]);
  return (
    <NpsScreen title="Disparos do NPS" ai={ai}>
      <DispatchBoard data={npsSample()} part="rules" sender={sender} />
    </NpsScreen>
  );
}
