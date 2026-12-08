import { allBlocks } from "./email-blocks";
import type { EmailCampaign } from "./types";

/*
 * A conferência antes de enviar, a mesma para a lista do passo de envio e para quem for gravar o envio no
 * servidor. Erro impede; aviso só alerta, como imagem sem texto alternativo.
 */

export type EmailCheck = { id: string; ok: boolean; level: "error" | "warning"; label: string; hint?: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function checkEmail(email: Pick<EmailCampaign, "subject" | "preheader" | "fromName" | "fromEmail" | "audience" | "doc">): EmailCheck[] {
  const blocks = allBlocks(email.doc);
  const images = blocks.filter((block) => block.kind === "image");
  const buttons = blocks.filter((block) => block.kind === "button");
  return [
    { id: "subject", ok: email.subject.trim().length > 0, level: "error", label: "Assunto preenchido" },
    { id: "subject-size", ok: email.subject.length <= 70, level: "warning", label: "Assunto com até 70 caracteres", hint: "Assuntos longos são cortados no celular." },
    { id: "preheader", ok: email.preheader.trim().length > 0, level: "warning", label: "Texto de pré-visualização", hint: "É a linha que aparece ao lado do assunto." },
    { id: "sender", ok: email.fromName.trim().length > 0 && emailPattern.test(email.fromEmail), level: "error", label: "Remetente com nome e e-mail válido" },
    { id: "audience", ok: email.audience.length > 0, level: "error", label: "Pelo menos uma lista de destinatários" },
    { id: "content", ok: blocks.length > 0, level: "error", label: "O e-mail tem conteúdo" },
    { id: "images", ok: images.every((block) => block.kind === "image" && block.src), level: "error", label: "Toda imagem tem uma foto escolhida" },
    { id: "alt", ok: images.every((block) => block.kind === "image" && block.alt.trim()), level: "warning", label: "Imagens com texto alternativo", hint: "Muitos leitores bloqueiam imagens e o texto aparece no lugar." },
    { id: "links", ok: buttons.every((block) => block.kind === "button" && /^(https?:\/\/.+|mailto:.+|tel:.+)/.test(block.href)), level: "error", label: "Todo botão leva a um link válido" },
  ];
}

export const blockingChecks = (checks: EmailCheck[]) => checks.filter((check) => !check.ok && check.level === "error");
