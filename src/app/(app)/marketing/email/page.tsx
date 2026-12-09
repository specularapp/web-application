import { getAiUsageData } from "@/features/ai/queries";
import { EmailScreen } from "@/features/marketing/components/email-screen";
import { loadEmailData } from "@/features/marketing/email-queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "E-mail marketing",
  description: "Campanhas de e-mail com modelos, prévia, agendamento e as métricas de abertura e clique",
  path: "/marketing/email",
  noIndex: true,
});

export default async function EmailMarketingPage() {
  const [ai, data] = await Promise.all([getAiUsageData(), loadEmailData("/marketing/email")]);

  return <EmailScreen data={data} ai={ai} />;
}
