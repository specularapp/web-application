"use client";

import { createContext, useContext } from "react";
import type { Credential } from "@/features/credentials/summary";

export type CredentialsState = {
  credentials: Credential[];
  /** Uma credencial criada ou editada na janela entra (ou troca) na lista do editor. */
  saved: (credential: Credential) => void;
  removed: (id: string) => void;
};

/* As credenciais da equipe para os passos que pedem autenticação: o editor carrega a lista com a página e o campo
   Credencial, lá no fundo da janela do passo, lê e atualiza por aqui, sem passar por cada camada. */
export const CredentialsContext = createContext<CredentialsState>({ credentials: [], saved: () => undefined, removed: () => undefined });

export const useCredentials = () => useContext(CredentialsContext);
