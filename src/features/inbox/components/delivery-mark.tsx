"use client";

import { CheckIcon, ChecksIcon, ClockIcon, EyeIcon, WarningCircleIcon } from "@/components/ui/icon";
import { useInboxChannel } from "../channels";
import { deliveryLabels } from "../inbox";
import type { DeliveryStatus } from "../types";

/**
 * Como a mensagem da equipe andou, no jeito do canal: o WhatsApp marca entregue e lida com dois tiques, o azul quando
 * leu; o Instagram não conta entrega e só diz "Visto". Enviando e falha são iguais nos dois.
 */
export function DeliveryMark({ status }: { status: DeliveryStatus }) {
  const { receipts } = useInboxChannel();
  if (status === "sending") return <ClockIcon aria-label={deliveryLabels.sending} />;
  if (status === "failed") return <WarningCircleIcon weight="fill" data-failed="" aria-label={deliveryLabels.failed} />;
  if (receipts === "seen") return status === "read" ? <EyeIcon data-read="" aria-label="Visto" /> : <CheckIcon aria-label={deliveryLabels.sent} />;
  if (status === "sent") return <CheckIcon aria-label={deliveryLabels.sent} />;
  return <ChecksIcon data-read={status === "read" || undefined} aria-label={deliveryLabels[status]} />;
}
