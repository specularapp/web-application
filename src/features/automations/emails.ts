import "server-only";
import { hasResend } from "@/lib/env";
import type { EmailTone } from "@/lib/email/layout";
import { escapeHtml, sendHouseEmail } from "@/lib/resend/template";

/**
 * O e-mail que uma automação manda: o texto que a pessoa escreveu no nó, já com as variáveis resolvidas, no
 * layout da casa. Cada linha vira um parágrafo; uma linha que é só um endereço vira o botão, com o nome pelo
 * que o endereço abre, e o endereço escolhe também a cor da faixa do topo. Sem Resend configurado nada sai, e a
 * função diz isso para o registro da execução.
 */

export type AutomationEmail = {
  to: string;
  subject: string;
  body: string;
  teamName: string;
  teamEmail?: string | null;
  automationName: string;
};

const isUrl = (line: string) => /^https?:\/\/\S+$/i.test(line);

function buttonLabel(url: string) {
  if (/\/contrato\//.test(url)) return "Abrir o contrato";
  if (/cobranc|pagar|pagamento|checkout/i.test(url)) return "Pagar agora";
  if (/orcamento/i.test(url)) return "Abrir o orçamento";
  if (/\/pesquisa\//.test(url)) return "Responder a pesquisa";
  return "Abrir";
}

function toneOf(url: string | undefined): EmailTone {
  if (!url) return "account";
  if (/\/contrato\//.test(url)) return "contract";
  if (/cobranc|pagar|pagamento|checkout|orcamento/i.test(url)) return "billing";
  if (/\/pesquisa\//.test(url)) return "survey";
  return "account";
}

export async function sendAutomationEmail(input: AutomationEmail): Promise<boolean | "unconfigured"> {
  if (!hasResend()) return "unconfigured";

  const lines = input.body
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const url = lines.find(isUrl);
  const paragraphs = lines.filter((line) => line !== url);

  return sendHouseEmail({
    to: input.to,
    fromName: input.teamName,
    replyTo: input.teamEmail,
    subject: input.subject,
    preheader: paragraphs[0] ?? input.subject,
    recipient: input.to,
    tone: toneOf(url),
    sender: { name: input.teamName, email: input.teamEmail },
    cards: [
      {
        badge: input.teamName,
        blocks: [{ type: "title", text: input.subject }, ...paragraphs.map((line) => ({ type: "text" as const, html: escapeHtml(line) }))],
      },
      ...(url ? [{ blocks: [{ type: "subtitle" as const, text: "Próximo passo" }, { type: "button" as const, label: buttonLabel(url), url }] }] : []),
    ],
    reason: `Você recebeu porque ${escapeHtml(input.teamName)} tem você como cliente ou contato.`,
  });
}
