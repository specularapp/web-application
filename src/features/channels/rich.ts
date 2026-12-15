import { pixCopyPaste, type PixKeyType } from "@/lib/pix";

/**
 * As mensagens além do texto (2026-12-14), montadas pelas docs da Meta lidas no dia: o Pix e o botão com link. A
 * enquete, a localização, pedir a localização e o contato chegaram a entrar e saíram a pedido ("não precisa desses").
 */
export const pixKeyTypes = ["CPF", "CNPJ", "EMAIL", "PHONE", "EVP"] as const satisfies readonly PixKeyType[];

export const richLimits = {
  body: 1024,
  linkLabel: 20,
  pixDescription: 60,
  merchantName: 25,
  merchantCity: 15,
} as const;

/** A conta de recebimento que gera a cobrança (2026-12-15): sem ela, o Pix sai pela chave e o link é o digitado. */
export type RichProvider = "stripe" | "mercadopago" | "asaas" | "pagarme";

export type RichMessage =
  | { type: "pix"; amount: number; description: string; key: string; keyType: PixKeyType; merchantName: string; merchantCity: string; code?: string; provider?: RichProvider; payerEmail?: string }
  | { type: "link"; text: string; label: string; url: string; payment?: { provider: RichProvider; amount: number } };

export type RichKind = RichMessage["type"];

/** O que cada canal manda de verdade; o resto o compositor nem oferece. */
export const richByChannel: Record<"whatsapp" | "instagram" | "messenger", readonly RichKind[]> = {
  whatsapp: ["pix", "link"],
  instagram: ["pix", "link"],
  messenger: [],
};

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** O código copia e cola do Pix: o que veio do banco, ou o BR Code estático gerado pela chave. */
export function pixCodeOf(pix: Extract<RichMessage, { type: "pix" }>, reference: string) {
  return pix.code?.trim() || pixCopyPaste({ key: pix.key, keyType: pix.keyType, amount: pix.amount, merchantName: pix.merchantName, merchantCity: pix.merchantCity, txid: reference, description: pix.description });
}

/** Como a mensagem fica guardada e aparece no balão: o texto, a nota de pé e os botões, nos três canais. */
export function richSummary(rich: RichMessage, reference: string): { text: string; footer?: string; buttons: string[] } {
  switch (rich.type) {
    case "pix":
      return { text: `Pix de ${money(rich.amount)}${rich.description ? `\n${rich.description}` : ""}\n\nPix copia e cola:\n${pixCodeOf(rich, reference)}`, footer: rich.merchantName ? `Para ${rich.merchantName}` : "Pix gerado pelo Mercado Pago", buttons: ["Copiar código Pix"] };
    case "link":
      return { text: rich.text, footer: rich.url, buttons: [rich.label] };
  }
}

const trimTo = (value: string, max: number) => value.trim().slice(0, max);

/** O corpo do `POST /{phone-number-id}/messages` do WhatsApp, sem o destinatário (quem envia põe o `to`). */
export function whatsappRichPayload(rich: RichMessage, reference: string): Record<string, unknown> {
  switch (rich.type) {
    case "pix":
      return {
        type: "interactive",
        interactive: {
          type: "order_details",
          body: { text: trimTo(`Pix de ${money(rich.amount)}${rich.description ? `: ${rich.description}` : ""}`, richLimits.body) },
          action: {
            name: "review_and_pay",
            parameters: {
              reference_id: reference,
              type: "digital-goods",
              payment_type: "br",
              payment_settings: [
                { type: "pix_dynamic_code", pix_dynamic_code: { code: pixCodeOf(rich, reference), merchant_name: trimTo(rich.merchantName, richLimits.merchantName), key: rich.key.trim(), key_type: rich.keyType } },
              ],
              currency: "BRL",
              total_amount: { value: rich.amount, offset: 100 },
            },
          },
        },
      };
    case "link":
      return {
        type: "interactive",
        interactive: { type: "cta_url", body: { text: trimTo(rich.text, richLimits.body) }, action: { name: "cta_url", parameters: { display_text: trimTo(rich.label, richLimits.linkLabel), url: rich.url } } },
      };
  }
}

/** O `message` do Instagram: o Pix como texto com o código e o link como cartão com botão. */
export function instagramRichMessage(rich: RichMessage, reference: string): Record<string, unknown> {
  switch (rich.type) {
    case "pix": {
      const summary = richSummary(rich, reference);
      return { text: `${summary.text}\n\n${summary.footer}`.slice(0, 1000) };
    }
    case "link":
      return {
        attachment: {
          type: "template",
          payload: { template_type: "generic", elements: [{ title: trimTo(rich.text, 80), buttons: [{ type: "web_url", url: rich.url, title: trimTo(rich.label, richLimits.linkLabel) }] }] },
        },
      };
  }
}

/** O endereço público do QR Code do Pix, que a Meta busca para mandar a imagem ao contato. */
export function pixQrUrl(origin: string, code: string) {
  return `${origin.replace(/\/$/, "")}/api/pix/qr?c=${encodeURIComponent(code)}`;
}
