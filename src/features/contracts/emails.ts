import "server-only";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { escapeHtml, sendHouseEmail, strong } from "@/lib/resend/template";

/**
 * Os e-mails do contrato, no layout da casa (`lib/email/layout.ts`): o **convite de assinatura**, um para cada
 * parte com o link dela, e a **cópia assinada**, para as duas quando a última assina. Falam em nome de quem emitiu
 * e respondem para o e-mail dela. Sem Resend configurado nada sai e a função diz isso, para a tela avisar que o
 * registro ficou e o e-mail não foi.
 */

export type InviteEmail = {
  to: string;
  name: string;
  title: string;
  reference: string;
  issuerName: string;
  issuerEmail?: string | null;
  /** Quem pediu a assinatura, para o convite dizer de quem vem. */
  senderName: string;
  url: string;
  /** `yyyy-MM-dd`; nulo sem prazo. */
  expiresAt: string | null;
  /** Reenvio: o assunto e a etiqueta dizem que é um lembrete. */
  reminder?: boolean;
};

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** O convite de assinatura de uma parte, com o link dela. Falha de entrega não derruba o envio: o registro fica e dá para reenviar. */
export async function sendSignatureInviteEmail(input: InviteEmail) {
  const until = input.expiresAt ? format(parseISO(input.expiresAt), "d 'de' MMMM 'de' yyyy", { locale: ptBR }) : null;
  const subject = input.reminder ? `Lembrete: contrato ${input.reference} aguarda sua assinatura` : `Contrato ${input.reference} para sua assinatura`;

  return sendHouseEmail({
    to: input.to,
    fromName: input.issuerName,
    replyTo: input.issuerEmail,
    subject,
    preheader: `${input.senderName} enviou o contrato "${input.title}" para você assinar`,
    recipient: input.to,
    tone: input.reminder ? "reminder" : "contract",
    sender: { name: input.issuerName, email: input.issuerEmail },
    cards: [
      {
        badge: input.reminder ? "Aguardando sua assinatura" : `Contrato ${input.reference}`,
        blocks: [
          { type: "title", text: input.reminder ? `Falta a sua assinatura, ${firstNameOf(input.name)}` : "Seu contrato está pronto para assinatura" },
          {
            type: "text",
            html: input.reminder
              ? `O contrato ${strong(input.title)} ainda aguarda a sua assinatura.`
              : `${escapeHtml(firstNameOf(input.name))}, ${escapeHtml(input.senderName)}, da ${escapeHtml(input.issuerName)}, enviou o contrato ${strong(input.title)} para você revisar e assinar.`,
          },
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Resumo" },
          {
            type: "details",
            rows: [
              ["Contrato", input.reference],
              ["Enviado por", input.issuerName],
              ...(until ? [["Assine até", until] as [string, string]] : []),
            ],
          },
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Revise e assine" },
          { type: "text", html: "Leia com calma e assine ao final da página. A assinatura é digital e fica registrada com data e hora." },
          { type: "button", label: "Revisar e assinar", url: input.url },
          { type: "note", html: "O link é pessoal e vale só para a sua assinatura. Não o repasse a outras pessoas." },
        ],
      },
    ],
    reason: `Você recebeu porque ${escapeHtml(input.issuerName)} informou seu endereço num contrato.`,
  });
}

export type SignedCopyEmail = {
  to: string;
  name: string;
  title: string;
  reference: string;
  issuerName: string;
  issuerEmail?: string | null;
  url: string;
};

/** A cópia assinada, para as duas partes, quando a última assina: o link abre o documento com as assinaturas e o PDF para baixar. */
export async function sendSignedCopyEmail(input: SignedCopyEmail) {
  return sendHouseEmail({
    to: input.to,
    fromName: input.issuerName,
    replyTo: input.issuerEmail,
    subject: `Contrato ${input.reference} assinado por todas as partes`,
    preheader: `O contrato "${input.title}" foi assinado por todas as partes`,
    recipient: input.to,
    tone: "success",
    sender: { name: input.issuerName, email: input.issuerEmail },
    cards: [
      {
        badge: "Contrato assinado",
        blocks: [
          { type: "title", text: `Tudo assinado, ${firstNameOf(input.name)}` },
          { type: "text", html: `O contrato ${strong(input.title)}, com ${escapeHtml(input.issuerName)}, foi assinado por todas as partes.` },
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Guarde a sua cópia" },
          { type: "text", html: "O documento com as assinaturas e o registro de data e hora fica disponível no link, com o PDF para baixar." },
          { type: "button", label: "Abrir o contrato assinado", url: input.url },
        ],
      },
    ],
    reason: `Você recebeu porque assinou um contrato com ${escapeHtml(input.issuerName)}.`,
  });
}
