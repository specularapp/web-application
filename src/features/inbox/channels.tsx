"use client";

import { createContext, useContext, type ReactNode } from "react";
import { InstagramLogoIcon, MessengerLogoIcon, WhatsappLogoIcon, type Icon } from "@/components/ui/icon";
import { formatPhone } from "./inbox";
import type { InboxContact } from "./types";

export type ChannelId = "whatsapp" | "instagram" | "messenger";

/**
 * O que muda de um canal para outro na mesma caixa de entrada. O resto (lista, conversa, ficha, filtros, responsável,
 * janela de 24 horas, que é regra da Meta nos dois) é igual.
 */
export type InboxChannel = {
  id: ChannelId;
  name: string;
  icon: Icon;
  /** Como o contato é chamado por baixo do nome: o telefone ou o @ do perfil. */
  address: (contact: InboxContact) => string;
  addressLabel: string;
  /** Para onde o endereço leva: ligar ou abrir o perfil. */
  addressHref: (contact: InboxContact) => string | null;
  /** O que a busca da lista também casa além do nome: os dígitos do telefone ou o @. */
  addressSearch: (contact: InboxContact, query: string) => boolean;
  /** Modelos aprovados: só o WhatsApp tem. Sem eles, a janela fechada deixa só nota interna. */
  templates: boolean;
  /** A equipe abre conversa nova (no WhatsApp, por modelo); no Instagram só o contato começa. */
  startsConversation: boolean;
  /** O WhatsApp marca entregue e lida com dois tiques; o Instagram só diz "Visto". */
  receipts: "ticks" | "seen";
  /** `*negrito*`, `_itálico_` e companhia: só o WhatsApp desenha. */
  formatting: boolean;
  /** O fecho do aviso de janela fechada, dizendo o que ainda dá para fazer. */
  closedHint: (contactName: string) => string;
};

export const whatsappChannel: InboxChannel = {
  id: "whatsapp",
  name: "WhatsApp",
  icon: WhatsappLogoIcon,
  address: (contact) => (contact.phone ? formatPhone(contact.phone) : ""),
  addressLabel: "Telefone",
  addressHref: (contact) => (contact.phone ? `tel:+${contact.phone}` : null),
  addressSearch: (contact, query) => {
    const digits = query.replace(/\D/g, "");
    return digits.length >= 3 && Boolean(contact.phone?.includes(digits));
  },
  templates: true,
  startsConversation: true,
  receipts: "ticks",
  formatting: true,
  closedHint: (contactName) => `Para falar com ${contactName}, envie um modelo aprovado.`,
};

export const instagramChannel: InboxChannel = {
  id: "instagram",
  name: "Instagram",
  icon: InstagramLogoIcon,
  address: (contact) => (contact.username ? `@${contact.username}` : ""),
  addressLabel: "Perfil",
  addressHref: (contact) => (contact.username ? `https://instagram.com/${contact.username}` : null),
  addressSearch: (contact, query) => {
    const handle = query.trim().replace(/^@/, "").toLowerCase();
    return handle.length >= 2 && Boolean(contact.username?.toLowerCase().includes(handle));
  },
  templates: false,
  startsConversation: false,
  receipts: "seen",
  formatting: false,
  closedHint: (contactName) => `O Instagram só deixa responder até 24 horas depois da última mensagem de ${contactName}.`,
};

/* O Messenger (2026-12-07): o contato é a pessoa que escreveu para a página, sem telefone nem @ para mostrar; a
   equipe só responde dentro de 24 horas da última mensagem dela, como no Instagram. */
export const messengerChannel: InboxChannel = {
  id: "messenger",
  name: "Messenger",
  icon: MessengerLogoIcon,
  address: () => "",
  addressLabel: "Perfil",
  addressHref: () => null,
  addressSearch: () => false,
  templates: false,
  startsConversation: false,
  receipts: "seen",
  formatting: false,
  closedHint: (contactName) => `O Messenger só deixa responder até 24 horas depois da última mensagem de ${contactName}.`,
};

export const channels: Record<ChannelId, InboxChannel> = { whatsapp: whatsappChannel, instagram: instagramChannel, messenger: messengerChannel };

const ChannelContext = createContext<InboxChannel>(whatsappChannel);

export function InboxChannelProvider({ channel, children }: { channel: InboxChannel; children: ReactNode }) {
  return <ChannelContext.Provider value={channel}>{children}</ChannelContext.Provider>;
}

/** O canal da caixa em volta. Fora de uma (o compositor da ficha do funil), vale o WhatsApp. */
export const useInboxChannel = () => useContext(ChannelContext);
