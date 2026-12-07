/**
 * As credenciais das automações (2026-12-06), no modelo das credenciais genéricas do n8n: um nome, um tipo e o
 * segredo, que fica cifrado no servidor. A tela só conhece o que está aqui; o segredo nunca volta para ela.
 */

export type CredentialKind = "bearer" | "basic" | "header" | "query";

export type Credential = {
  id: string;
  name: string;
  kind: CredentialKind;
  /** O segredo mascarado, para a pessoa reconhecer qual é: "Bearer ••••a1b2". */
  hint: string;
  updatedAt: string;
};

/** Os tipos, com o nome que a pessoa lê e o que cada um pede. */
export const credentialKinds: Record<CredentialKind, { label: string; description: string }> = {
  bearer: {
    label: "Token Bearer",
    description: "Manda Authorization: Bearer <token>, o mais comum em APIs.",
  },
  basic: {
    label: "Usuário e senha (Basic)",
    description: "Manda Authorization: Basic com usuário e senha.",
  },
  header: {
    label: "Cabeçalho próprio",
    description: "Um cabeçalho com nome e valor, como X-API-Key.",
  },
  query: {
    label: "Parâmetro na URL",
    description: "Um parâmetro no endereço, como ?api_key=...",
  },
};
