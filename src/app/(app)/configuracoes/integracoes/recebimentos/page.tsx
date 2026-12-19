import { getAiUsageData } from "@/features/ai/queries";
import { PaymentsSettings } from "@/features/payments/components/payments-settings";
import { getPaymentsSettings } from "@/features/payments/queries";
import { createMetadata } from "@/lib/metadata";

export const metadata = createMetadata({
  title: "Recebimentos",
  description: "Stripe, Mercado Pago, Asaas e Pagar.me conectados para gerar link de pagamento e Pix na conversa",
  path: "/configuracoes/integracoes/recebimentos",
  noIndex: true,
});

export default async function PaymentsPage() {
  const [data, ai] = await Promise.all([getPaymentsSettings(), getAiUsageData()]);
  return <PaymentsSettings connections={data.connections} transactions={data.transactions} canManage={data.canManage} ai={ai} />;
}
