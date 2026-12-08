"use client";

import { useCallback, useRef, useState } from "react";

const LIMIT = 60;
/** Mudanças seguidas com a mesma chave dentro deste intervalo viram um passo só do desfazer. */
const MERGE_MS = 1_200;

/**
 * Um valor com o desfazer e o refazer, para os editores da casa. Toda mudança passa por `change`, que guarda o
 * estado anterior; `key` junta mudanças seguidas do mesmo tipo (a digitação num campo) num passo só. O histórico
 * mora em referências, lidas e escritas só nos gestos, e a tela recebe dele apenas se há passos para cada lado.
 */
export function useHistory<T>(initial: T) {
  const [value, setValue] = useState(initial);
  const [version, setVersion] = useState(0);
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const last = useRef({ key: "", at: 0 });
  const current = useRef(initial);

  const commit = useCallback((next: T) => {
    current.current = next;
    setValue(next);
    setVersion((count) => count + 1);
    setSteps({ undo: past.current.length, redo: future.current.length });
  }, []);

  const change = useCallback(
    (next: T | ((value: T) => T), key = "") => {
      const resolved = typeof next === "function" ? (next as (value: T) => T)(current.current) : next;
      if (resolved === current.current) return;
      const now = Date.now();
      const merge = key !== "" && last.current.key === key && now - last.current.at < MERGE_MS;
      if (!merge) {
        past.current = [...past.current.slice(-(LIMIT - 1)), current.current];
        future.current = [];
      }
      last.current = { key, at: now };
      commit(resolved);
    },
    [commit],
  );

  const travel = useCallback(
    (direction: "undo" | "redo") => {
      const from = direction === "undo" ? past : future;
      const to = direction === "undo" ? future : past;
      const target = from.current.at(-1);
      if (target === undefined) return;
      from.current = from.current.slice(0, -1);
      to.current = [...to.current, current.current];
      last.current = { key: "", at: 0 };
      commit(target);
    },
    [commit],
  );

  const undo = useCallback(() => travel("undo"), [travel]);
  const redo = useCallback(() => travel("redo"), [travel]);

  return { value, change, undo, redo, canUndo: steps.undo > 0, canRedo: steps.redo > 0, version };
}
