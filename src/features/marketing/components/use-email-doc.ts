"use client";

import { useHistory } from "@/hooks/use-history";
import type { EmailDocument } from "../email-document";

export type Selection = { kind: "row"; id: string } | { kind: "block"; id: string } | null;

/** O documento do editor de e-mail com o desfazer e o refazer da casa. */
export function useEmailDoc(initial: EmailDocument) {
  const { value: doc, ...history } = useHistory(initial);
  return { doc, ...history };
}
