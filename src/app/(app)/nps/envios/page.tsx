import { getAiUsageData } from "@/features/ai/queries";
import { DispatchBoard } from "@/features/nps/components/dispatch-board";
import { NpsScreen } from "@/features/nps/components/nps-screen";
import { getSurveyBrand } from "@/features/nps/queries";
import { npsSample } from "@/features/nps/sample";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Envios do NPS",
  description: "As pesquisas que já saíram e as que estão na fila, com a situação de cada envio",
  path: "/nps/envios",
  noIndex: true,
});

export default async function NpsSendsPage() {
  const [ai, sender] = await Promise.all([getAiUsageData(), getSurveyBrand("/nps/envios")]);
  return (
    <NpsScreen title="Envios do NPS" ai={ai}>
      <DispatchBoard data={npsSample()} part="sends" sender={sender} />
    </NpsScreen>
  );
}
