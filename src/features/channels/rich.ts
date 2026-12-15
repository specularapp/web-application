import { pixCopyPaste, type PixKeyType } from "@/lib/pix";

/**
 * As mensagens além do texto (2026-12-14, a pedido: "integre tudo do Meta, para enviar enquete, pix etc."), montadas
 * pelas docs da Meta lidas no dia. Nem o WhatsApp Cloud API nem o Instagram têm enquete nativa: a "enquete" vira
 * pergunta com opções, em botões (até 3) ou lista (até 10) no WhatsApp e respostas rápidas (até 13) no Instagram, e o
 * toque do contato volta como mensagem de texto com a opção escolhida.
 */
export const pixKeyTypes = ["CPF", "CNPJ", "EMAIL", "PHONE", "EVP"] as const satisfies readonly PixKeyType[];

export const richLimits = {
  body: 1024,
  option: 20,
  whatsappOptions: 10,
  instagramOptions: 13,
  buttonsMax: 3,
  linkLabel: 20,
  listButton: 20,
  pixDescription: 60,
  merchantName: 25,
  merchantCity: 15,
} as const;

export type RichMessage =
  | { type: "options"; text: string; options: string[] }
  | { type: "pix"; amount: number; description: string; key: string; keyType: PixKeyType; merchantName: string; merchantCity: string; code?: string }
  | { type: "link"; text: string; label: string; url: string }
  | { type: "location"; latitude: number; longitude: number; name?: string; address?: string }
  | { type: "location_request"; text: string }
  | { type: "contact"; name: string; phone?: string; email?: string; company?: string };

export type RichKind = RichMessage["type"];

/** O que cada canal manda de verdade; o resto o compositor nem oferece. */
export const richByChannel: Record<"whatsapp" | "instagram" | "messenger", readonly RichKind[]> = {
  whatsapp: ["options", "pix", "link", "location", "location_request", "contact"],
  instagram: ["options", "pix", "link"],
  messenger: [],
};

const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** O código copia e cola do Pix: o que veio do banco, ou o BR Code estático gerado pela chave. */
export function pixCodeOf(pix: Extract<RichMessage, { type: "pix" }>, reference: string) {
  return pix.code?.trim() || pixCopyPaste({ key: pix.key, keyType: pix.keyType, amount: pix.amount, merchantName: pix.merchantName, merchantCity: pix.merchantCity, txid: reference, description: pix.description });
}

const mapsUrl = (latitude: number, longitude: number) => `https://maps.google.com/?q=${latitude},${longitude}`;

/** Como a mensagem fica guardada e aparece no balão: o texto, a nota de pé e os botões, nos três canais. */
export function richSummary(rich: RichMessage, reference: string): { text: string; footer?: string; buttons: string[] } {
  switch (rich.type) {
    case "options":
      return { text: rich.text, buttons: rich.options };
    case "pix":
      return { text: `Pix de ${money(rich.amount)}${rich.description ? `\n${rich.description}` : ""}\n\nPix copia e cola:\n${pixCodeOf(rich, reference)}`, footer: `Para ${rich.merchantName}`, buttons: ["Copiar código Pix"] };
    case "link":
      return { text: rich.text, footer: rich.url, buttons: [rich.label] };
    case "location":
      return { text: [`📍 ${rich.name || "Localização"}`, rich.address, mapsUrl(rich.latitude, rich.longitude)].filter(Boolean).join("\n"), buttons: [] };
    case "location_request":
      return { text: rich.text, buttons: ["Enviar localização"] };
    case "contact":
      return { text: [`👤 ${rich.name}`, rich.company, rich.phone, rich.email].filter(Boolean).join("\n"), buttons: [] };
  }
}

const trimTo = (value: string, max: number) => value.trim().slice(0, max);

/** O corpo do `POST /{phone-number-id}/messages` do WhatsApp, sem o destinatário (quem envia põe o `to`). */
export function whatsappRichPayload(rich: RichMessage, reference: string): Record<string, unknown> {
  switch (rich.type) {
    case "options":
      if (rich.options.length <= richLimits.buttonsMax) {
        return {
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: trimTo(rich.text, richLimits.body) },
            action: { buttons: rich.options.map((title, index) => ({ type: "reply", reply: { id: `opcao-${index + 1}`, title: trimTo(title, richLimits.option) } })) },
          },
        };
      }
      return {
        type: "interactive",
        interactive: {
          type: "list",
          body: { text: trimTo(rich.text, richLimits.body) },
          action: {
            button: "Ver opções",
            sections: [{ title: "Opções", rows: rich.options.slice(0, richLimits.whatsappOptions).map((title, index) => ({ id: `opcao-${index + 1}`, title: trimTo(title, 24) })) }],
          },
        },
      };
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
    case "location":
      return { type: "location", location: { latitude: String(rich.latitude), longitude: String(rich.longitude), ...(rich.name ? { name: rich.name } : {}), ...(rich.address ? { address: rich.address } : {}) } };
    case "location_request":
      return { type: "interactive", interactive: { type: "location_request_message", body: { text: trimTo(rich.text, richLimits.body) }, action: { name: "send_location" } } };
    case "contact":
      return {
        type: "contacts",
        contacts: [
          {
            name: { formatted_name: rich.name, first_name: rich.name.split(" ")[0] },
            ...(rich.phone ? { phones: [{ phone: rich.phone, type: "CELL" }] } : {}),
            ...(rich.email ? { emails: [{ email: rich.email, type: "WORK" }] } : {}),
            ...(rich.company ? { org: { company: rich.company } } : {}),
          },
        ],
      };
  }
}

/** O `message` do Instagram; nulo no que o Instagram não manda (localização e contato). */
export function instagramRichMessage(rich: RichMessage, reference: string): Record<string, unknown> | null {
  switch (rich.type) {
    case "options":
      return {
        text: trimTo(rich.text, 1000),
        quick_replies: rich.options.slice(0, richLimits.instagramOptions).map((title, index) => ({ content_type: "text", title: trimTo(title, richLimits.option), payload: `opcao-${index + 1}` })),
      };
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
    default:
      return null;
  }
}
