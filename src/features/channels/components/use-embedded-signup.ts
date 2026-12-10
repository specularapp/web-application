"use client";

import { useEffect, useRef, useState } from "react";

/*
 * O cadastro incorporado do WhatsApp pelo SDK da Meta (2026-12-09). O popup abre no clique (fora do clique, o navegador
 * bloqueia), então o SDK carrega quando a tela monta. A configuração (`config_id`) decide a versão do cadastro; o
 * `featureType` liga a coexistência, em que o número segue no app WhatsApp Business do celular. O evento
 * `WA_EMBEDDED_SIGNUP` chega por `postMessage` com a conta, o número e o portfólio escolhidos, e o código chega no
 * retorno do `FB.login`. Os dois vão para o servidor, que confere tudo no token.
 */

export type EmbeddedSignupConfig = { appId: string; configId: string; version: string };

export type SignupSession = { wabaId?: string; phoneNumberId?: string; businessId?: string };

export type SignupOutcome = { status: "code"; code: string; session: SignupSession } | { status: "cancel"; step: string | null } | { status: "error"; message: string };

type LoginResponse = { authResponse?: { code?: string } | null };
type FacebookSdk = {
  init: (options: Record<string, unknown>) => void;
  login: (callback: (response: LoginResponse) => void, options: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

const SDK_URL = "https://connect.facebook.net/pt_BR/sdk.js";
/* Só a Meta fala com a tela: facebook.com ou um subdomínio dele, sempre por HTTPS. */
const META_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*facebook\.com$/;
const metaId = (value: unknown) => {
  const id = typeof value === "number" ? String(value) : typeof value === "string" ? value : "";
  return /^[0-9]{5,30}$/.test(id) ? id : undefined;
};

let sdk: Promise<FacebookSdk> | null = null;

function loadSdk(config: EmbeddedSignupConfig) {
  if (window.FB) return Promise.resolve(window.FB);
  if (sdk) return sdk;
  sdk = new Promise<FacebookSdk>((resolve, reject) => {
    window.fbAsyncInit = () => {
      if (!window.FB) return reject(new Error("SDK da Meta sem FB"));
      window.FB.init({ appId: config.appId, autoLogAppEvents: false, xfbml: false, version: config.version });
      resolve(window.FB);
    };
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      sdk = null;
      reject(new Error("SDK da Meta não carregou"));
    };
    document.body.appendChild(script);
  });
  return sdk;
}

/* O que o evento traz muda entre as versões do cadastro: a conta vem em `waba_id` (v4) ou em `messaging_account_ids` (v5). */
function sessionOf(data: Record<string, unknown>): SignupSession {
  const accounts = Array.isArray(data.messaging_account_ids) ? data.messaging_account_ids : Array.isArray(data.waba_ids) ? data.waba_ids : [];
  return { wabaId: metaId(data.waba_id) ?? metaId(accounts[0]), phoneNumberId: metaId(data.phone_number_id), businessId: metaId(data.business_id) };
}

export function useEmbeddedSignup(config: EmbeddedSignupConfig | null) {
  const [ready, setReady] = useState(false);
  const session = useRef<SignupSession>({});
  const stopped = useRef<{ step: string | null } | { message: string } | null>(null);

  useEffect(() => {
    if (!config) return;
    let alive = true;
    loadSdk(config)
      .then(() => alive && setReady(true))
      .catch(() => alive && setReady(false));

    const onMessage = (event: MessageEvent) => {
      if (!META_ORIGIN.test(event.origin)) return;
      let message: unknown = event.data;
      if (typeof message === "string") {
        try {
          message = JSON.parse(message);
        } catch {
          return;
        }
      }
      if (!message || typeof message !== "object") return;
      const { type, event: kind, data } = message as { type?: unknown; event?: unknown; data?: unknown };
      if (type !== "WA_EMBEDDED_SIGNUP") return;
      const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
      if (typeof kind === "string" && kind.startsWith("FINISH")) session.current = { ...session.current, ...Object.fromEntries(Object.entries(sessionOf(payload)).filter(([, value]) => value)) };
      else if (kind === "CANCEL") stopped.current = { step: typeof payload.current_step === "string" ? payload.current_step : null };
      else if (kind === "ERROR") stopped.current = { message: typeof payload.error_message === "string" ? payload.error_message.slice(0, 200) : "A Meta interrompeu o cadastro." };
    };
    window.addEventListener("message", onMessage);
    return () => {
      alive = false;
      window.removeEventListener("message", onMessage);
    };
  }, [config]);

  /* Chamado direto no clique. Devolve falso quando o SDK ainda não carregou. */
  const launch = (onDone: (outcome: SignupOutcome) => void) => {
    if (!config || !window.FB) return false;
    session.current = {};
    stopped.current = null;
    window.FB.login(
      (response) => {
        const code = response.authResponse?.code;
        /* O evento costuma chegar antes do código; um instante de folga cobre o caso contrário. */
        window.setTimeout(() => {
          if (code) return onDone({ status: "code", code, session: session.current });
          const reason = stopped.current;
          if (reason && "message" in reason) return onDone({ status: "error", message: reason.message });
          onDone({ status: "cancel", step: reason && "step" in reason ? reason.step : null });
        }, 400);
      },
      {
        config_id: config.configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" },
      },
    );
    return true;
  };

  return { ready, launch };
}
