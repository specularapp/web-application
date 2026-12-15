import { z } from "zod";
import { MAX_CHECKLIST, MAX_DURATION, MAX_PEOPLE, MIN_DURATION, calendarKindValues, calendarStatusValues, isDay } from "./summary";

const checklistItemSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().trim().min(1, "Escreva o item da conferência.").max(120, "O item aceita até 120 caracteres."),
  done: z.boolean(),
  assigneeId: z.uuid().nullable().default(null),
});

const eventFields = {
  title: z.string().trim().min(2, "Dê um nome ao compromisso.").max(120, "O nome aceita até 120 caracteres."),
  kind: z.enum(calendarKindValues),
  clientId: z.uuid().nullable(),
  ownerId: z.uuid("Escolha quem responde pelo compromisso."),
  peopleIds: z.array(z.uuid()).max(MAX_PEOPLE, `Um compromisso aceita até ${MAX_PEOPLE} pessoas.`),
  startsAt: z.iso.datetime({ offset: true, error: "Escolha a data e a hora." }),
  durationMinutes: z
    .number()
    .int()
    .min(MIN_DURATION, `A duração mínima é de ${MIN_DURATION} minutos.`)
    .max(MAX_DURATION, "A duração máxima é de 12 horas."),
  location: z.string().trim().max(160, "O local aceita até 160 caracteres."),
  notes: z.string().trim().max(2000, "As observações aceitam até 2000 caracteres."),
  checklist: z.array(checklistItemSchema).max(MAX_CHECKLIST, `A conferência aceita até ${MAX_CHECKLIST} itens.`),
};

/** Ao marcar de dentro de uma conversa, o compromisso guarda de qual veio; o vínculo só existe na criação. */
export const createCalendarEventSchema = z.object({ ...eventFields, conversationId: z.uuid().nullable().optional() });
export const updateCalendarEventSchema = z.object(eventFields).partial().extend({ id: z.uuid() });
export const calendarEventStatusSchema = z.object({ id: z.uuid(), status: z.enum(calendarStatusValues) });
export const calendarEventIdSchema = z.object({ id: z.uuid() });
/** O corpo que confirma o compromisso com o contato pela API: só existe o caminho de ida. */
export const calendarEventConfirmSchema = z.object({ id: z.uuid(), confirmed: z.literal(true) });

const daySchema = z.string().refine(isDay, "Dia inválido.");
/** A janela que a API lista: no máximo 62 dias, para ninguém pedir a agenda inteira de uma vez. */
export const calendarRangeSchema = z
  .object({ from: daySchema, to: daySchema })
  .refine((range) => range.to >= range.from, "O fim da janela vem depois do começo.")
  .refine((range) => Date.parse(range.to) - Date.parse(range.from) <= 62 * 86_400_000, "A janela aceita até 62 dias.");

export type CreateCalendarEventInput = z.infer<typeof createCalendarEventSchema>;
export type UpdateCalendarEventInput = z.infer<typeof updateCalendarEventSchema>;
