import { WindowFields } from "@/components/ui/segmented-window";
import { formatMoney } from "@/lib/utils/format";
import { dateBr } from "./money";

export type ChargePreviewDraft = {
  amount: number;
  installments: { number: number; amount: number; dueDate: string }[];
};

/**
 * As parcelas da nova cobrança ou despesa como vão ficar, só de leitura, num segmento da janela em segmentos
 * (2026-12-08, a pedido: "precisa usar o mesmo modelo que temos para adicionar [...] igual tem do adicionar
 * WhatsApp"). A capa, o valor, o pagamento e a linha da lista da prévia antiga foram para a identidade da janela;
 * aqui ficou o que ela não comporta: cada parcela com o vencimento e o valor, a última com o resto dos centavos.
 */
export function ChargePreview({ draft }: { draft: ChargePreviewDraft }) {
  const money = (cents: number) => (draft.amount > 0 ? formatMoney(cents) : "Sem valor");
  return (
    <WindowFields
      sections={[
        {
          fields: draft.installments.map((installment) => ({ label: `Parcela ${installment.number}, ${dateBr(installment.dueDate)}`, value: money(installment.amount), span: 2 as const })),
        },
      ]}
    />
  );
}
