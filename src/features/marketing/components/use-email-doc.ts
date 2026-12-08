"use client";

import { useCallback, useRef, useState } from "react";
import type { EmailDocument } from "../email-document";

export type Selection = { kind: "row"; id: string } | { kind: "block"; id: string } | null;

const LIMIT = 60;
/** Digitação no mesmo lugar dentro deste intervalo vira um passo só do desfazer. */
const MERGE_MS = 1_200;

/**
 * O documento do editor com o desfazer e o refazer. Toda mudança passa por `change`, que guarda o estado
 * anterior; `key` junta mudanças seguidas do mesmo tipo (a digitação num bloco) num passo só. O histórico mora
 * em referências, lidas e escritas só nos gestos, e a tela recebe dele apenas quantos passos há para cada lado.
 */
export function useEmailDoc(initial: EmailDocument) {
  const [doc, setDoc] = useState(initial);
  const [version, setVersion] = useState(0);
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });
  const past = useRef<EmailDocument[]>([]);
  const future = useRef<EmailDocument[]>([]);
  const last = useRef({ key: "", at: 0 });
  const current = useRef(initial);

  const commit = useCallback((value: EmailDocument) => {
    current.current = value;
    setDoc(value);
    setVersion((count) => count + 1);
    setSteps({ undo: past.current.length, redo: future.current.length });
  }, []);

  const change = useCallback(
    (next: EmailDocument | ((doc: EmailDocument) => EmailDocument), key = "") => {
      const value = typeof next === "function" ? next(current.current) : next;
      if (value === current.current) return;
      const now = Date.now();
      const merge = key !== "" && last.current.key === key && now - last.current.at < MERGE_MS;
      if (!merge) {
        past.current = [...past.current.slice(-(LIMIT - 1)), current.current];
        future.current = [];
      }
      last.current = { key, at: now };
      commit(value);
    },
    [commit],
  );

  const travel = useCallback(
    (direction: "undo" | "redo") => {
      const from = direction === "undo" ? past : future;
      const to = direction === "undo" ? future : past;
      const target = from.current.at(-1);
      if (!target) return;
      from.current = from.current.slice(0, -1);
      to.current = [...to.current, current.current];
      last.current = { key: "", at: 0 };
      commit(target);
    },
    [commit],
  );

  const undo = useCallback(() => travel("undo"), [travel]);
  const redo = useCallback(() => travel("redo"), [travel]);

  return { doc, change, undo, redo, canUndo: steps.undo > 0, canRedo: steps.redo > 0, version };
}
