import { siteConfig } from "@/lib/metadata";
import type { TeamBrandOrganization } from "@/components/layout/team-brand";

/*
 * A ficha que o próprio cliente preenche, do lado leve: o endereço do link e o que a página pública recebe. O
 * serviço e as funções do banco moram em `profile-service.ts`.
 */

/** O endereço público da ficha, o que a equipe manda ao cliente: absoluto, para colar em qualquer lugar. */
export const clientProfileUrl = (token: string) => `${siteConfig.url}/ficha/${token}`;

/** Os dados do cadastro que a ficha mostra para o cliente conferir e completar. */
export type PublicClientProfile = {
  client: {
    name: string;
    company: string | null;
    role: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
    city: string | null;
    document: string | null;
    /** Quando o cliente enviou a ficha pela última vez; nulo enquanto não enviou. */
    submittedAt: string | null;
  };
  organization: TeamBrandOrganization;
};
