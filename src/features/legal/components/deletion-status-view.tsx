import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { DeletionStatus } from "@/features/channels/compliance";
import { company } from "@/lib/company";

const when = (iso: string) => format(parseISO(iso), "d 'de' MMMM 'de' yyyy, HH:mm", { locale: ptBR });

/** A situação de um pedido de exclusão que chegou pela Meta, pelo código de confirmação. */
export function DeletionStatusView({ code, status }: { code: string; status: DeletionStatus | null }) {
  if (!code) {
    return <p>Informe o código de confirmação que a Meta mostrou, no endereço desta página, para ver a situação do pedido.</p>;
  }
  if (!status) {
    return (
      <>
        <p>
          Não encontramos um pedido com o código <strong>{code}</strong>. Confira o código ou escreva para{" "}
          <a href={`mailto:${company.privacy}`}>{company.privacy}</a>.
        </p>
      </>
    );
  }
  return (
    <>
      <h2>Pedido {status.code}</h2>
      <ul>
        <li>
          Situação: <strong>{status.status === "completed" ? "Concluído, os dados foram apagados" : "Recebido, em andamento"}</strong>
        </li>
        <li>Recebido em {when(status.createdAt)}</li>
        {status.completedAt && <li>Concluído em {when(status.completedAt)}</li>}
      </ul>
      <p>
        {status.found
          ? "Foram apagados o acesso ao WhatsApp ou ao Instagram autorizado por você e as conversas recebidas por esses canais. Ficam apenas os registros que a lei manda guardar."
          : "Não havia acesso ao WhatsApp ou ao Instagram guardado para esta conta da Meta, então não ficou nada dela com a gente."}{" "}
        Dúvidas: <a href={`mailto:${company.privacy}`}>{company.privacy}</a>.
      </p>
    </>
  );
}
