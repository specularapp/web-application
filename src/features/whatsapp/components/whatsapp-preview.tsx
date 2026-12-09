import { WhatsAppMockup, withVariables, type MockSender } from "@/components/ui/message-mockup";
import { fillBody, type TemplateButton } from "../types";

export type PreviewMessage = { headerText?: string | null; body: string; footer?: string | null; buttons?: TemplateButton[] };

/**
 * O modelo como chega no WhatsApp do contato (2026-12-09), no celular da casa e na conversa de verdade: o nome e a logo
 * de quem manda no topo, o balão com o cabeçalho, o texto, o rodapé e os botões embaixo. As variáveis aparecem com o
 * valor quando a tela já sabe qual é, e em destaque quando ainda não sabe.
 */
export function WhatsappPreview({ sender, message, values = [] }: { sender: MockSender; message: PreviewMessage; values?: string[] }) {
  const body = message.body.trim() || "A mensagem aparece aqui enquanto você escreve.";
  return (
    <WhatsAppMockup
      sender={sender}
      messages={[
        {
          day: "Hoje",
          time: "09:30",
          text: fillBody(body, values),
          content: withVariables(body, values),
          header: message.headerText || null,
          footer: message.footer || null,
          buttons: (message.buttons ?? []).filter((button) => button.text).map((button) => ({ text: button.text, kind: button.type === "URL" ? "link" : "reply" })),
        },
      ]}
    />
  );
}
