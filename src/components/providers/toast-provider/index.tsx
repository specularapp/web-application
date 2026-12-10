"use client";

import styled from "@emotion/styled";
import { CheckCircleIcon } from "@/components/ui/icon";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";
import { MOBILE_QUERY } from "@/hooks/use-media-query";
import { useCelebration, type CelebrationOptions } from "@/components/providers/celebration-provider";
import { Toast, toastKindIcon, toastKindOf, toastToneOf, type ToastAction, type ToastKind, type ToastTone } from "@/components/ui/toast";

export type ToastFeedback = Partial<Omit<CelebrationOptions, "title" | "description">> & {
  title?: string;
  description?: string;
};

export type ToastOptions = {
  title: string;
  description: string;
  tone?: ToastTone;
  kind?: ToastKind;
  action?: ToastAction;
  duration?: number;
  /** Ajusta a janela de uma criação bem sucedida. `false` preserva o recibo discreto no canto. */
  feedback?: false | ToastFeedback;
};

type ToastEntry = ToastOptions & { id: string; open: boolean };

type ToastContextValue = {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
};

const MAX_VISIBLE = 3;
const DEFAULT_DURATION = 3000;
const LEAVE_DURATION = 240;

const ToastContext = createContext<ToastContextValue | null>(null);

const Viewport = styled.div`
  position: fixed;
  inset-block-start: var(--space-4);
  inset-inline-end: var(--space-4);
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: min(26rem, calc(100vw - var(--space-8)));
  pointer-events: none;

  @media ${MOBILE_QUERY} {
    inset-inline: var(--space-3);
    inset-block-start: calc(var(--space-3) + env(safe-area-inset-top));
    width: auto;
  }
`;

// Três segundos para todo tom, erro incluído (decisão de 2026-09-04; antes o erro ficava até agir). Quem
// precisar de mais passa `duration`.
function durationOf(entry: ToastEntry) {
  return entry.duration ?? DEFAULT_DURATION;
}

function ToastItem({ entry, onDismiss }: { entry: ToastEntry; onDismiss: (id: string) => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(durationOf(entry));

  useEffect(() => {
    if (paused || !entry.open || remaining.current <= 0) return;
    const started = Date.now();
    const timer = window.setTimeout(() => onDismiss(entry.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, entry.open, entry.id, onDismiss]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
  };

  return (
    <Toast
      title={entry.title}
      description={entry.description}
      tone={entry.tone}
      kind={entry.kind}
      action={entry.action}
      state={entry.open ? "open" : "closed"}
      onDismiss={() => onDismiss(entry.id)}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={onBlur}
    />
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const { celebrate } = useCelebration();
  const [entries, setEntries] = useState<ToastEntry[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: string) => {
    setEntries((current) => current.map((entry) => (entry.id === id ? { ...entry, open: false } : entry)));
    window.setTimeout(() => {
      setEntries((current) => current.filter((entry) => entry.id !== id));
    }, LEAVE_DURATION);
  }, []);

  const toast = useCallback((options: ToastOptions) => {
    counter.current += 1;
    const id = `toast-${counter.current}`;
    /* Só a criação abre a janela: excluir, editar, mover, copiar e o resto ficam no recibo do canto. */
    /* Todo retorno é o mesmo toast (2026-12-10, a pedido). A janela de comemoração fica só para a tela que a monta de
       propósito, com `feedback` próprio, e só quando algo nasceu e deu certo: é o cadastro de cliente e de fornecedor. */
    const feedback = options.feedback;
    const tone = options.tone ?? toastToneOf(options.title);
    if (feedback && tone === "success" && /\bcriad[oa]s?\b/i.test(options.title)) {
      const kind = options.kind ?? toastKindOf(options.title);
      celebrate({
        title: feedback.title ?? options.title,
        description: feedback.description ?? options.description,
        icon: feedback.icon ?? (kind ? toastKindIcon[kind] : CheckCircleIcon),
        hue: feedback.hue ?? "var(--sys-blue)",
        confetti: feedback.confetti ?? true,
        figure: feedback.figure,
        visual: feedback.visual,
        action: feedback.action,
        closeLabel: feedback.closeLabel,
        children: feedback.children,
      });
      return id;
    }
    setEntries((current) => [...current, { ...options, id, open: true }]);
    return id;
  }, [celebrate]);

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);
  const visible = entries.slice(0, MAX_VISIBLE);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Viewport>
        {visible.map((entry) => (
          <ToastItem key={entry.id} entry={entry} onDismiss={dismiss} />
        ))}
      </Viewport>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast precisa estar dentro de ToastProvider");
  return context;
}
