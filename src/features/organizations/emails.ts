import "server-only";
import { hasResend } from "@/lib/env";
import { sendHouseEmail, strong } from "@/lib/resend/template";

type InviteEmail = {
  to: string;
  name: string;
  teamName: string;
  inviterName: string | null;
  /** A foto de quem convida, um endereço público; sem ela, as iniciais. */
  inviterAvatarUrl?: string | null;
  url: string;
};

/**
 * O convite para entrar numa equipe, no layout da casa (`lib/email/layout.ts`). O convite já está registrado
 * quando o e-mail sai, então falha de entrega não derruba a ação: a pessoa continua na lista como pendente e o
 * convite pode ser reenviado.
 */
export async function sendInviteEmail(input: InviteEmail) {
  if (!hasResend()) return false;
  const who = input.inviterName ?? "Alguém da equipe";

  return sendHouseEmail({
    to: input.to,
    subject: `${who} convidou você para a equipe ${input.teamName} na Specular`,
    preheader: `Aceite o convite para trabalhar junto na ${input.teamName}`,
    recipient: input.to,
    tone: "invite",
    cards: [
      {
        badge: "Convite para a equipe",
        blocks: [
          { type: "person", name: who, photoUrl: input.inviterAvatarUrl, caption: `Convidou você para a equipe ${input.teamName}` },
          { type: "title", text: `${who} convidou você para a ${input.teamName}` },
          { type: "text", html: `Olá, ${strong(input.name)}. Aceite o convite para trabalhar junto na equipe ${strong(input.teamName)} dentro da Specular.` },
          { type: "button", label: "Aceitar o convite", url: input.url },
          { type: "note", html: "O convite vale por 7 dias e precisa ser aceito com este mesmo e-mail. Se você não conhece quem convidou, ignore esta mensagem." },
        ],
      },
    ],
    reason: "Você recebeu porque alguém da equipe convidou este endereço.",
  });
}
