import { eventLabels, fillSurveyText } from "../labels";
import type { DispatchRule } from "../types";
import { EmailMockup, WhatsAppMockup, type MockSender } from "@/components/ui/message-mockup";

const SAMPLE = { name: "Helena Prado", project: "Rebranding Atelier Prado" };

const delays: Record<number, string> = { 1: "1 hora depois", 6: "6 horas depois", 24: "1 dia depois", 48: "2 dias depois", 72: "3 dias depois", 168: "7 dias depois", 720: "30 dias depois", 2160: "90 dias depois" };

export const delayLabel = (hoursAfter: number) => delays[hoursAfter] ?? `${hoursAfter} horas depois`;

const days = (hours: number) => (hours / 24 === 1 ? "um dia" : `${hours / 24} dias`);

export const reminderLabel = (hours: number | null) => (hours ? `Depois de ${hours / 24 === 1 ? "1 dia" : `${hours / 24} dias`} sem resposta` : "Sem lembrete");

/** A regra dita em uma frase: quando sai, o que respeita e se lembra. */
export const ruleSentence = (rule: DispatchRule) =>
  `${delayLabel(rule.delayHours)} ${eventLabels[rule.event].after}, fora da janela das ${rule.quietFrom} às ${rule.quietTo}${rule.reminderHours ? `, com lembrete ${days(rule.reminderHours)} depois sem resposta` : ", sem lembrete"}.`;

/** A mensagem como chega ao cliente, no canal da regra e dentro do celular da casa, com um cliente de exemplo. */
export function RuleMessage({ rule, sender }: { rule: DispatchRule; sender: MockSender }) {
  const message = fillSurveyText(rule.message, SAMPLE);
  const first = SAMPLE.name.split(" ")[0];
  if (rule.channel === "whatsapp") {
    return (
      <WhatsAppMockup
        sender={sender}
        button="Responder a pesquisa"
        messages={[
          { day: "Hoje", time: "10:12", text: message || "Mensagem sem texto" },
          ...(rule.reminderHours ? [{ day: rule.reminderHours <= 24 ? "Amanhã" : `Em ${rule.reminderHours / 24} dias`, time: "10:12", text: `Oi, ${first}! Ainda dá tempo de responder, leva um minuto.`, note: "Lembrete" }] : []),
        ]}
      />
    );
  }
  return <EmailMockup sender={sender} recipient={first} subject={message || "Assunto do e-mail"} greeting={`Oi, ${first}! O ${SAMPLE.project} foi entregue. Conta para a gente como foi trabalhar conosco?`} button="Responder em um minuto" />;
}
