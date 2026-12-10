import "server-only";
import { formatMoney } from "@/lib/utils/format";
import { escapeHtml, sendHouseEmail, strong } from "@/lib/resend/template";
import { chargeMethods, installmentLabel, longDate, partyOf } from "./labels";
import type { Charge, Installment } from "./summary";

/**
 * Os e-mails da cobrança, no layout da casa (`lib/email/layout.ts`): a **cobrança** e o **lembrete** para o
 * cliente, com o valor da próxima parcela em destaque, os detalhes e o botão para o link; o **pagamento
 * confirmado** para o cliente, quando a equipe dá baixa; e o **aviso à equipe** quando o cliente diz pelo link
 * que pagou. Os do cliente falam em nome da equipe e respondem para o e-mail dela. Sem Resend configurado nada
 * sai e a função diz isso, para a tela avisar.
 */

export type ChargeIssuer = { name: string; email?: string | null; phone?: string | null };

const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;
const nextOpen = (charge: Charge) => [...charge.installments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).find((installment) => !installment.paidAt);
const projectOf = (charge: Charge) => charge.project?.name ?? charge.title;

export async function sendChargeEmail(input: { charge: Charge; url: string; issuer: ChargeIssuer; reminder: boolean }) {
  const { charge, url, issuer, reminder } = input;
  /* Sem e-mail não há para quem mandar: a cobrança avulsa se compartilha pelo link, e não por e-mail. */
  const payer = partyOf(charge);
  if (!payer.email) return false;
  const next = nextOpen(charge);
  const total = charge.installments.length;
  const due = next ? `${total > 1 ? `${next.number}ª parcela, vence` : "Vence"} em ${longDate(next.dueDate)}` : undefined;
  const subject = reminder ? `Lembrete: cobrança ${charge.reference} em aberto` : `Cobrança ${charge.reference}: ${charge.title}`;

  return sendHouseEmail({
    to: payer.email,
    fromName: issuer.name,
    replyTo: issuer.email,
    subject,
    preheader: `${formatMoney(next?.amount ?? charge.amount)}${next ? ` com vencimento em ${longDate(next.dueDate)}` : ""}`,
    recipient: payer.email,
    tone: reminder ? "reminder" : "billing",
    sender: issuer,
    cards: [
      {
        badge: reminder ? "Lembrete de cobrança" : `Cobrança ${charge.reference}`,
        blocks: [
          { type: "title", text: reminder ? `Um lembrete, ${firstNameOf(payer.name)}` : `Olá, ${firstNameOf(payer.name)}` },
          {
            type: "text",
            html: reminder
              ? `A cobrança ${strong(charge.reference)}, referente a ${strong(projectOf(charge))}, segue em aberto. Se já pagou, pode desconsiderar este e-mail.`
              : `${escapeHtml(issuer.name)} enviou a cobrança de ${strong(projectOf(charge))}${total > 1 ? `, em ${total} parcelas` : ""}.`,
          },
          { type: "amount", value: formatMoney(next?.amount ?? charge.amount), caption: due },
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Detalhes da cobrança" },
          {
            type: "details",
            rows: [
              ["Referência", charge.reference],
              ["Valor total", formatMoney(charge.amount)],
              ...(total > 1 ? [["Parcelas", `${total} parcelas`] as [string, string]] : []),
              ["Forma de pagamento", chargeMethods[charge.method].label],
            ],
          },
          ...(charge.paymentInfo ? [{ type: "note" as const, html: `Como pagar: ${escapeHtml(charge.paymentInfo)}` }] : []),
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Pague pelo link" },
          { type: "text", html: "No link você vê as parcelas, a forma de pagamento e avisa quando pagar. Ele é pessoal, não compartilhe." },
          { type: "button", label: reminder ? "Pagar agora" : "Ver e pagar a cobrança", url },
        ],
      },
    ],
    reason: `Você recebeu porque ${escapeHtml(issuer.name)} emitiu uma cobrança para você.`,
  });
}

/** O recibo para o cliente quando a equipe dá baixa numa parcela: o projeto segue, e o e-mail diz o que vem depois. */
export async function sendPaymentConfirmedEmail(input: { charge: Charge; installment: Installment; url: string; issuer: ChargeIssuer }) {
  const { charge, installment, url, issuer } = input;
  const payer = partyOf(charge);
  if (!payer.email) return false;
  const total = charge.installments.length;
  const next = nextOpen(charge);
  const project = charge.project?.name;
  const method = installment.paidMethod ?? charge.method;

  return sendHouseEmail({
    to: payer.email,
    fromName: issuer.name,
    replyTo: issuer.email,
    subject: project ? `Pagamento confirmado: ${project}` : `Pagamento confirmado da cobrança ${charge.reference}`,
    preheader: `Recebemos ${formatMoney(installment.amount)} referente a ${projectOf(charge)}`,
    recipient: payer.email,
    tone: "success",
    sender: issuer,
    cards: [
      {
        badge: "Pagamento confirmado",
        blocks: [
          { type: "title", text: `Recebemos seu pagamento, ${firstNameOf(payer.name)}` },
          {
            type: "text",
            html: project
              ? `Obrigado. O pagamento foi confirmado e o projeto ${strong(project)} segue aprovado com ${escapeHtml(issuer.name)}.`
              : `Obrigado. ${escapeHtml(issuer.name)} confirmou o pagamento da cobrança ${strong(charge.reference)}.`,
          },
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Recibo" },
          {
            type: "details",
            rows: [
              ["Valor pago", formatMoney(installment.amount)],
              ...(installment.paidAt ? [["Pago em", longDate(installment.paidAt)] as [string, string]] : []),
              ["Forma", chargeMethods[method].label],
              ["Referência", `${charge.reference}, ${installmentLabel(installment.number, total).toLowerCase()}`],
            ],
          },
        ],
      },
      ...(next
        ? [{ blocks: [{ type: "subtitle" as const, text: "Próxima parcela" }, { type: "text" as const, html: `${strong(formatMoney(next.amount))} com vencimento em ${escapeHtml(longDate(next.dueDate))}. Avisamos alguns dias antes.` }] }]
        : []),
      {
        blocks: [
          { type: "subtitle", text: "Seu comprovante" },
          { type: "text", html: "No link da cobrança ficam o recibo e o histórico de todas as parcelas." },
          { type: "button", label: "Ver o recibo", url },
        ],
      },
    ],
    reason: `Você recebeu porque pagou uma cobrança de ${escapeHtml(issuer.name)}.`,
  });
}

export async function sendPaymentReportedEmail(input: { to: string; charge: Charge; installment: Installment; appUrl: string }) {
  const { to, charge, installment, appUrl } = input;
  const payer = partyOf(charge).name;
  const parcel = installmentLabel(installment.number, charge.installments.length);
  return sendHouseEmail({
    to,
    subject: `${payer} avisou o pagamento da ${parcel.toLowerCase()} de ${charge.reference}`,
    preheader: `Confirme o recebimento de ${formatMoney(installment.amount)}`,
    recipient: to,
    tone: "billing",
    cards: [
      {
        badge: "Pagamento avisado",
        blocks: [
          { type: "title", text: `${payer} avisou que pagou` },
          { type: "text", html: `O cliente disse pelo link que pagou a ${escapeHtml(parcel.toLowerCase())} da cobrança ${strong(charge.reference)}. A entrada só vai para o caixa quando você confirmar.` },
          { type: "amount", value: formatMoney(installment.amount), caption: `vencimento em ${longDate(installment.dueDate)}` },
        ],
      },
      {
        blocks: [
          { type: "subtitle", text: "Confira e confirme" },
          { type: "text", html: "Veja o extrato da conta e dê baixa na parcela pela ficha da cobrança. O cliente recebe o recibo na hora." },
          { type: "button", label: "Abrir a cobrança", url: appUrl, fallback: false },
        ],
      },
    ],
    reason: "Você recebeu porque é da equipe que emitiu a cobrança.",
  });
}
