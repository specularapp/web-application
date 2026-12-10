import "server-only";
import { hasResend } from "@/lib/env";
import { siteConfig } from "@/lib/metadata";
import { getFromEmail, getResend } from "./client";

import { composeEmail, type EmailDocument } from "@/lib/email/layout";

export { escapeHtml, strong } from "@/lib/email/layout";

/** As imagens do e-mail saem sempre do aplicativo em produção: o e-mail é aberto longe da máquina de quem desenvolve. */
const emailAssets = `https://${siteConfig.hosts.app}`;

export const composeHouseEmail = (doc: EmailDocument) => composeEmail(doc, emailAssets);

export type HouseEmail = EmailDocument & {
  to: string;
  /** O nome que aparece como remetente; o endereço é sempre o da casa. */
  fromName?: string;
  /** Para onde vai a resposta: o e-mail da equipe, nos e-mails que ela manda ao cliente. */
  replyTo?: string | null;
};

/** Monta no layout da casa e entrega. Sem Resend configurado nada sai e a função diz isso, para a tela avisar. */
export async function sendHouseEmail(email: HouseEmail): Promise<boolean> {
  const { html, text } = composeHouseEmail(email);
  const sent = await deliverTracked({ to: email.to, subject: email.subject, html, text, fromName: email.fromName, replyTo: email.replyTo });
  if (!sent.ok) console.error("e-mail falhou:", sent.error);
  return sent.ok;
}

export type TrackedEmail = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  /** O nome que aparece como remetente; o endereço de saída é sempre o domínio verificado. */
  fromName?: string;
  replyTo?: string | null;
  headers?: Record<string, string>;
};

const senderOf = (name?: string) => {
  const address = getFromEmail();
  const clean = name?.replace(/["<>\r\n]/g, "").trim();
  if (!clean) return address;
  const bare = address.match(/<([^>]+)>/)?.[1] ?? address;
  return `"${clean}" <${bare}>`;
};

/**
 * Entrega e devolve o id que o Resend deu, que é por onde o webhook acha a entrega depois (aberto, clicado,
 * devolvido). Para o NPS e as campanhas, que acompanham a situação de cada destinatário.
 */
export async function deliverTracked(email: TrackedEmail): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!hasResend()) return { ok: false, error: "O envio de e-mail não está configurado neste ambiente." };
  try {
    const { data, error } = await getResend().emails.send({
      from: senderOf(email.fromName),
      to: email.to,
      subject: email.subject,
      html: email.html,
      ...(email.text ? { text: email.text } : {}),
      ...(email.replyTo ? { replyTo: email.replyTo } : {}),
      ...(email.headers ? { headers: email.headers } : {}),
    });
    if (error || !data) return { ok: false, error: error?.message.slice(0, 300) ?? "O Resend recusou o envio." };
    return { ok: true, id: data.id };
  } catch (error) {
    console.error("e-mail falhou:", error);
    return { ok: false, error: "Não foi possível falar com o Resend." };
  }
}

/** Vários de uma vez (até 100 por chamada), cada um com o próprio corpo: o disparo das campanhas. */
export async function deliverBatch(emails: TrackedEmail[]): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  if (!hasResend()) return { ok: false, error: "O envio de e-mail não está configurado neste ambiente." };
  try {
    const { data, error } = await getResend().batch.send(
      emails.map((email) => ({
        from: senderOf(email.fromName),
        to: email.to,
        subject: email.subject,
        html: email.html,
        ...(email.text ? { text: email.text } : {}),
        ...(email.replyTo ? { replyTo: email.replyTo } : {}),
        ...(email.headers ? { headers: email.headers } : {}),
      })),
    );
    if (error || !data) return { ok: false, error: error?.message.slice(0, 300) ?? "O Resend recusou o lote." };
    return { ok: true, ids: data.data.map((item) => item.id) };
  } catch (error) {
    console.error("lote de e-mail falhou:", error);
    return { ok: false, error: "Não foi possível falar com o Resend." };
  }
}
