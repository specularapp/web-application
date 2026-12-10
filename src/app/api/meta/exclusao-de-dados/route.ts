import { dataDeletionRoute } from "@/features/channels/compliance-routes";

/** URL de callback de exclusão de dados dos apps da Meta: apaga e devolve `{ url, confirmation_code }`. */
export const POST = dataDeletionRoute;
