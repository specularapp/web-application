import { z } from "zod";
import { paymentProviderValues } from "./providers";

export const connectPaymentSchema = z.object({
  provider: z.enum(paymentProviderValues),
  secret: z.string().trim().min(10, "Cole a chave inteira.").max(400, "A chave está longa demais."),
});

export type ConnectPaymentInput = z.infer<typeof connectPaymentSchema>;

export const paymentProviderSchema = z.object({ provider: z.enum(paymentProviderValues) });

/** Gerar um link ou um Pix na conta conectada: o valor em centavos, o que se cobra e quem paga. */
export const generatePaymentSchema = z.object({
  provider: z.enum(paymentProviderValues),
  kind: z.enum(["link", "pix"]),
  amount: z.number().int().min(100, "O valor mínimo é R$ 1,00.").max(100_000_000, "Confira o valor."),
  title: z.string().trim().min(2, "Diga o que está sendo cobrado.").max(120),
  payerEmail: z.email("Confira o e-mail de quem paga.").max(160).nullable().optional(),
  payerName: z.string().trim().max(120).nullable().optional(),
});

export type GeneratePaymentInput = z.infer<typeof generatePaymentSchema>;
