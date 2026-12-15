"use client";

import { useState, type FormEvent } from "react";
import { PublicShell } from "@/components/layout/public-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { CheckCircleIcon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { callAction } from "@/lib/action";
import { submitClientProfileAction } from "../actions";
import type { PublicClientProfile } from "../profile";
import { clientLimits } from "../schemas";
import styles from "./public-client-profile.module.css";

type Values = { name: string; company: string; role: string; email: string; phone: string; website: string; city: string; document: string };

/**
 * A ficha que o próprio cliente preenche (2026-12-14, a pedido: "um formulário da ficha do cliente para ele
 * preencher com as informações dele"), na moldura das páginas públicas: a identidade da equipe no topo e, numa
 * coluna, os dados dele, já com o que o cadastro tem para ele conferir e completar. O que ficar em branco não apaga
 * nada do cadastro. Depois de enviar, o agradecimento toma o lugar do formulário.
 */
export function PublicClientProfileForm({ data, token }: { data: PublicClientProfile; token: string }) {
  const [values, setValues] = useState<Values>({
    name: data.client.name ?? "",
    company: data.client.company ?? "",
    role: data.client.role ?? "",
    email: data.client.email ?? "",
    phone: data.client.phone ?? "",
    website: (data.client.website ?? "").replace(/^https?:\/\//, ""),
    city: data.client.city ?? "",
    document: data.client.document ?? "",
  });
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<{ error: string; field?: string } | null>(null);
  const [done, setDone] = useState(false);

  const set = (field: keyof Values, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setFailure(null);
  };
  const errorOf = (field: keyof Values) => (failure?.field === field ? failure.error : undefined);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setFailure(null);
    const result = await callAction(submitClientProfileAction(token, values));
    setPending(false);
    if (!result.ok) {
      setFailure({ error: result.error, field: "field" in result ? result.field : undefined });
      return;
    }
    setDone(true);
  };

  return (
    <PublicShell organization={data.organization} note="Os seus dados vão só para a equipe que pediu">
      {done ? (
        <div className={styles.success} role="status">
          <CheckCircleIcon weight="fill" aria-hidden="true" />
          <h1 className={styles.title}>Ficha enviada</h1>
          <p className={styles.lead}>Obrigado, {values.name.split(" ")[0]}. A equipe da {data.organization.name} já recebeu os seus dados.</p>
        </div>
      ) : (
        <form className={styles.form} noValidate onSubmit={(event) => void submit(event)}>
          <div className={styles.intro}>
            <span className={styles.eyebrow}>Ficha de cadastro</span>
            <h1 className={styles.title}>Os seus dados</h1>
            <p className={styles.lead}>
              {data.client.submittedAt ? "Você já enviou esta ficha. Se algo mudou, corrija e envie de novo." : `Confira e complete os dados abaixo para a ${data.organization.name} manter o seu cadastro em dia.`}
            </p>
          </div>

          <div className={styles.fields}>
            <Field label="Nome" required error={errorOf("name")} revealError={Boolean(errorOf("name"))}>
              <Input value={values.name} maxLength={clientLimits.name} autoComplete="name" disabled={pending} onChange={(change) => set("name", change.target.value)} />
            </Field>
            <div className={styles.pair}>
              <Field label="Empresa" error={errorOf("company")} revealError={Boolean(errorOf("company"))}>
                <Input value={values.company} maxLength={clientLimits.company} autoComplete="organization" disabled={pending} onChange={(change) => set("company", change.target.value)} />
              </Field>
              <Field label="Cargo ou área" error={errorOf("role")} revealError={Boolean(errorOf("role"))}>
                <Input value={values.role} maxLength={clientLimits.role} autoComplete="organization-title" disabled={pending} onChange={(change) => set("role", change.target.value)} />
              </Field>
            </div>
            <div className={styles.pair}>
              <Field label="E-mail" error={errorOf("email")} revealError={Boolean(errorOf("email"))}>
                <Input type="email" value={values.email} maxLength={clientLimits.email} autoComplete="email" inputMode="email" disabled={pending} onChange={(change) => set("email", change.target.value)} />
              </Field>
              <Field label="Telefone com DDD" error={errorOf("phone")} revealError={Boolean(errorOf("phone"))}>
                <Input type="text" mask="phone" value={values.phone} autoComplete="tel-national" inputMode="tel" disabled={pending} onChange={(change) => set("phone", change.target.value)} />
              </Field>
            </div>
            <div className={styles.pair}>
              <Field label="CPF ou CNPJ" error={errorOf("document")} revealError={Boolean(errorOf("document"))}>
                <Input type="text" mask="document" value={values.document} inputMode="numeric" disabled={pending} onChange={(change) => set("document", change.target.value)} />
              </Field>
              <Field label="Cidade" error={errorOf("city")} revealError={Boolean(errorOf("city"))}>
                <Input value={values.city} maxLength={clientLimits.city} autoComplete="address-level2" disabled={pending} onChange={(change) => set("city", change.target.value)} />
              </Field>
            </div>
            <Field label="Site" error={errorOf("website")} revealError={Boolean(errorOf("website"))}>
              <Input value={values.website} maxLength={clientLimits.website} placeholder="seusite.com.br" autoComplete="url" inputMode="url" disabled={pending} onChange={(change) => set("website", change.target.value)} />
            </Field>
          </div>

          {failure && !failure.field && (
            <p className={styles.error} role="alert">
              {failure.error}
            </p>
          )}

          <Button type="submit" fullWidth radius="md" loading={pending}>
            Enviar ficha
          </Button>
        </form>
      )}
    </PublicShell>
  );
}
