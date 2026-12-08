import { getAiUsageData } from "@/features/ai/queries";
import { ApprovalEditorScreen } from "@/features/approvals/components/approval-editor-screen";
import { getApprovalsScreenData } from "@/features/approvals/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({ title: "Nova aprovação", description: "Uma entrega para o cliente aprovar, com a primeira versão", path: "/aprovacoes/nova", noIndex: true });

// A criação de uma aprovação em página própria (2026-12-07), no padrão do editor de projeto.
export default async function NewApprovalPage() {
  const [{ projects }, ai] = await Promise.all([getApprovalsScreenData("/aprovacoes/nova"), getAiUsageData()]);
  return <ApprovalEditorScreen projects={projects} ai={ai} />;
}
