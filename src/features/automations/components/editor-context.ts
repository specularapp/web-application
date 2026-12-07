"use client";

import { createContext, useContext } from "react";

export type Branch = "yes" | "no" | null;

export type EditorActions = {
  /** Abre o leque lateral para ligar um passo novo à saída de um nó. */
  pickNext: (from: string, branch: Branch) => void;
  /** Abre o leque lateral para pôr um passo novo no meio de uma ligação. */
  insertOn: (edgeId: string) => void;
  /** Abre a janela do passo. */
  open: (id: string) => void;
  /** Tira um passo do fluxo. */
  remove: (id: string) => void;
  /** Tira uma ligação. */
  disconnect: (edgeId: string) => void;
  /** Testa só este passo, com o evento de exemplo. */
  testStep: (id: string) => void;
  /** Liga e desliga o passo, como o "desativar" do n8n. */
  toggleDisabled: (id: string) => void;
  /** Copia o passo ao lado, com a mesma configuração. */
  duplicate: (id: string) => void;
  /** O quadro só para ler, como no modo Execuções do n8n: sem as ações do hover, sem o "+" e sem arrastar. */
  readOnly: boolean;
};

/* As ações que os nós e as ligações do quadro precisam sem receber por prop: o React Flow desenha os dois por
   conta, então o contexto é o canal entre o editor e cada peça. */
export const EditorActionsContext = createContext<EditorActions>({
  pickNext: () => undefined,
  insertOn: () => undefined,
  open: () => undefined,
  remove: () => undefined,
  disconnect: () => undefined,
  testStep: () => undefined,
  toggleDisabled: () => undefined,
  duplicate: () => undefined,
  readOnly: false,
});

export const useEditorActions = () => useContext(EditorActionsContext);
