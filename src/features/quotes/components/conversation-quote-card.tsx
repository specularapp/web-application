"use client";

import { format, parseISO } from "date-fns";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowSquareOutIcon, CalculatorIcon, CopySimpleIcon, PaperPlaneTiltIcon } from "@/components/ui/icon";
import { ConversationCard, ConversationCardPeople } from "@/features/inbox/components/conversation-card";
import { formatMoney } from "@/lib/utils/format";
import type { ConversationQuote } from "../conversation";
import { quoteStatuses } from "../labels";
import { quoteShareUrl } from "../share";

type ConversationQuoteCardProps = {
  quote: ConversationQuote;
  /** Envia o orçamento ao contato pela conversa; sem isto, o cartão só leva ao orçamento. */
  onSend?: () => void;
  /** O envio está em curso: o botão espera. */
  sending?: boolean;
};

/**
 * O orçamento gerado de dentro de uma conversa, no lugar em que foi gerado: o número, a situação, o total e a
 * validade. O cartão é só da equipe. Enviar marca o orçamento como enviado e manda o link público ao contato pela
 * conversa; depois disso o segundo botão passa a copiar o link.
 */
export function ConversationQuoteCard({ quote, onSend, sending = false }: ConversationQuoteCardProps) {
  const { toast } = useToast();
  const status = quoteStatuses[quote.status];
  const sendable = quote.status === "draft" && onSend;

  const copy = async () => {
    const url = quoteShareUrl(quote.shareToken);
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link do orçamento copiado", description: "É o endereço que o cliente abre para ver e aprovar.", tone: "success" });
    } catch {
      toast({ title: "Link do orçamento", description: url, tone: "neutral" });
    }
  };

  return (
    <ConversationCard
      label={`Orçamento ${quote.number}: ${quote.title}`}
      icon={CalculatorIcon}
      hue="var(--sys-orange)"
      heading={`Orçamento ${quote.number}`}
      subtitle={quote.title}
      badge={
        <Badge tone={status.tone} size="sm">
          {status.label}
        </Badge>
      }
      headline={formatMoney(quote.total)}
      detail={`${quote.items === 1 ? "1 item" : `${quote.items} itens`}, ${quote.validUntil ? `válido até ${format(parseISO(quote.validUntil), "dd/MM/yyyy")}` : "sem validade"}`}
      actions={
        <>
          <Button variant="outline" size="sm" radius="full" fullWidth iconStart={<ArrowSquareOutIcon />} href={`/orcamentos/${quote.id}`}>
            Abrir
          </Button>
          {sendable ? (
            <Button size="sm" radius="full" fullWidth iconStart={<PaperPlaneTiltIcon />} loading={sending} onClick={onSend}>
              Enviar
            </Button>
          ) : (
            <Button variant="outline" size="sm" radius="full" fullWidth iconStart={<CopySimpleIcon />} onClick={() => void copy()}>
              Copiar link
            </Button>
          )}
        </>
      }
    >
      <ConversationCardPeople>
        <span>Para {quote.clientName}</span>
      </ConversationCardPeople>
    </ConversationCard>
  );
}
