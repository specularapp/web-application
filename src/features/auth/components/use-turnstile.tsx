"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { TURNSTILE_FIELD_NAME, TurnstileWidget } from "@/components/security/turnstile-widget";
import styles from "./auth-form.module.css";

export const TURNSTILE_UNAVAILABLE =
  "Não conseguimos carregar a verificação de segurança. Desative bloqueadores para este site e recarregue a página.";

/** Quanto o envio espera pela verificação antes de seguir sem ela. */
const GIVE_UP_MS = 6000;

export function useTurnstile(siteKey: string | undefined, resetOn: unknown) {
  const [token, setToken] = useState("");
  const [unavailable, setUnavailable] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const tokenRef = useRef("");
  const pendingForm = useRef<HTMLFormElement | null>(null);
  const forced = useRef(false);

  /* A verificação às vezes não termina nunca: a Cloudflare falha e tenta de novo sem parar (2026-12-11, visto no
     login: o botão girava para sempre). Depois de alguns segundos esperando, o envio sai sem o token, e o servidor
     responde com a mensagem de verificação, ou deixa passar a conta de revisão, que não depende dela. */
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      const form = pendingForm.current;
      if (!form || tokenRef.current) return;
      pendingForm.current = null;
      setWaiting(false);
      forced.current = true;
      form.requestSubmit();
    }, GIVE_UP_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  /* Quem clica antes de a verificação terminar não fica olhando para um botão desligado (2026-12-09, a pedido de
     deixar o login mais rápido): o envio fica guardado e sai sozinho assim que o token chega. O token entra no campo
     escondido na hora, porque o React só redesenharia depois do envio. */
  const verify = (value: string) => {
    tokenRef.current = value;
    setToken(value);
    setUnavailable(false);
    const form = pendingForm.current;
    if (!value || !form) return;
    pendingForm.current = null;
    setWaiting(false);
    const input = form.elements.namedItem(TURNSTILE_FIELD_NAME);
    if (input instanceof HTMLInputElement) input.value = value;
    form.requestSubmit();
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (forced.current) {
      forced.current = false;
      return;
    }
    if (!siteKey || tokenRef.current) return;
    event.preventDefault();
    pendingForm.current = event.currentTarget;
    setWaiting(true);
  };

  const field = siteKey ? (
    <>
      <TurnstileWidget
        siteKey={siteKey}
        onVerify={verify}
        onExpire={() => {
          tokenRef.current = "";
          setToken("");
        }}
        onUnavailable={() => setUnavailable(true)}
        resetOn={resetOn}
        className={styles.turnstile}
      />
      <input type="hidden" name={TURNSTILE_FIELD_NAME} value={token} readOnly />
    </>
  ) : null;

  return { verified: !siteKey || token !== "", waiting, unavailable, field, onSubmit };
}
