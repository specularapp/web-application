"use client";

import { callAction } from "@/lib/action";

import { DeviceMobileIcon, DotsThreeIcon, KeyIcon, ShieldCheckIcon, TrashIcon } from "@/components/ui/icon";
import type { Route } from "next";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle } from "@/components/ui/data-table";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { PasswordInput } from "@/components/ui/password-input";
import { Text } from "@/components/ui/text";
import { authenticatorAppOf, authenticatorApps, type AuthenticatorAppId } from "../authenticator-apps";
import { changePasswordAction, removeAuthenticatorAction, setAuthenticatorAppAction } from "../actions";
import type { Authenticator, SecuritySettings as SecurityData } from "../queries";
import { SettingsFact, SettingsTopic } from "./settings-page";
import styles from "./settings.module.css";

/* Os provedores de entrada com a logo real (2026-12-06, a pedido): a do Google em cores; GitHub e Apple, de uma cor só,
   na cor do texto. */
const providerBrands: Record<string, { label: string; logo: string; mono?: boolean }> = {
  google: { label: "Google", logo: "google-icon-logo" },
  github: { label: "GitHub", logo: "networks/github", mono: true },
  apple: { label: "Apple", logo: "apple", mono: true },
};

const MFA_RETURN = "/mfa?next=/configuracoes" as Route;

/**
 * A segurança da conta (2026-09-17; levada para dentro da página da conta em 2026-12-06, a pedido: "segurança pode
 * apagar e mova para conta as informações"): como a pessoa entra, a troca de senha (só para quem entra por senha) e
 * o autenticador de duas etapas, em blocos que a conta monta na coluna da direita. Cadastrar um autenticador leva ao
 * fluxo que já existe em `/mfa`, com volta para a conta; remover pede confirmação, porque a conta fica menos protegida.
 */
export function SecuritySections({ email, hasPassword, providers, authenticators }: SecurityData) {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Authenticator | null>(null);
  const [busy, setBusy] = useState(false);
  const [apps, setApps] = useState<Record<string, AuthenticatorAppId>>({});

  /* A troca aparece na hora; se o servidor recusar, a escolha anterior volta. */
  const chooseApp = async (factorId: string, app: AuthenticatorAppId) => {
    const previous = apps;
    setApps((current) => ({ ...current, [factorId]: app }));
    const result = await callAction(setAuthenticatorAppAction({ factorId, app }));
    if (!result.ok) {
      setApps(previous);
      toast({ title: "Não deu para trocar o aplicativo", description: result.error, tone: "danger" });
    }
  };

  const mismatch = confirm.length > 0 && confirm !== password;
  const canSave = password.length >= 8 && password === confirm && !saving;
  const verified = authenticators.filter((factor) => factor.verified);
  /* O app escolhido (a troca otimista primeiro) e o nome da linha: o do app, ou o que o fator recebeu ao nascer. */
  const appOf = (factor: Authenticator) => authenticatorAppOf(apps[factor.id] ?? factor.app);
  const titleOf = (factor: Authenticator) => {
    const app = appOf(factor);
    return app && app.id !== "other" ? app.label : factor.name;
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    const result = await callAction(changePasswordAction({ password }));
    setSaving(false);
    if (!result.ok) {
      if ("mfa" in result) {
        toast({ title: "Confirme o autenticador", description: result.error, tone: "info" });
        router.push(MFA_RETURN);
        return;
      }
      setError(result.error);
      return;
    }
    setPassword("");
    setConfirm("");
    toast({ title: "Senha trocada", description: "Use a nova na próxima entrada.", tone: "success" });
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    const result = await callAction(removeAuthenticatorAction(removing.id));
    setBusy(false);
    setRemoving(null);
    if (!result.ok) {
      toast({ title: "Não deu para remover", description: result.error, tone: "danger" });
      return;
    }
    toast({ title: "Autenticador removido", description: "A entrada volta a pedir só a senha.", tone: "success" });
    router.refresh();
  };


  return (
    <>
      {/* Um tópico só, no desenho dos outros da conta: os fatos de como a pessoa entra em colunas, a senha e as duas
          etapas. */}
      <SettingsTopic title="Segurança">
        <dl className={styles.topicGrid}>
          <SettingsFact label="Entrada">{email ?? "Sem e-mail"}</SettingsFact>
          <SettingsFact label="Acesso por">
            <span className={styles.rowLine}>
              {hasPassword && (
                <Badge tone="neutral" size="sm" icon={<KeyIcon />}>
                  Senha
                </Badge>
              )}
              {providers.map((provider) => {
                const brand = providerBrands[provider];
                return (
                  <Badge key={provider} tone="neutral" size="sm" icon={brand ? <BrandIcon name={brand.logo} color={!brand.mono} /> : undefined}>
                    {brand?.label ?? provider}
                  </Badge>
                );
              })}
            </span>
          </SettingsFact>
        </dl>

        {hasPassword && (
          <form className={styles.topicGrid} onSubmit={(event) => void changePassword(event)} noValidate>
            <Field label="Nova senha" required error={error ?? undefined}>
              <PasswordInput value={password} autoComplete="new-password" disabled={saving} invalid={Boolean(error)} onChange={(event) => setPassword(event.target.value)} />
            </Field>
            <Field label="Repita a nova senha" required error={mismatch ? "As senhas não batem" : undefined}>
              <PasswordInput value={confirm} autoComplete="new-password" disabled={saving} invalid={mismatch} onChange={(event) => setConfirm(event.target.value)} />
            </Field>
            <div className={`${styles.actions} ${styles.topicFull}`}>
              <Button type="submit" size="sm" radius="md" loading={saving} disabled={!canSave}>
                Trocar senha
              </Button>
            </div>
          </form>
        )}

        <div className={styles.list} aria-label="Verificação em duas etapas">
          {/* O título da parte com o cadastrar na ponta da mesma linha (a pedido, 2026-12-06). */}
          <div className={styles.twoStepHead}>
            <Text as="span" variant="footnote" tone="secondary">
              Verificação em duas etapas
            </Text>
            <Button variant="outline" size="sm" radius="md" iconStart={<DeviceMobileIcon />} href={MFA_RETURN}>
              {verified.length > 0 ? "Cadastrar outro" : "Cadastrar autenticador"}
            </Button>
          </div>
          {verified.length === 0 ? (
            <Text variant="footnote" tone="secondary">
              Nenhum autenticador cadastrado. A conta entra só com a senha.
            </Text>
          ) : (
            <DataTable
              label="Autenticadores cadastrados"
              rows={verified}
              rowKey={(factor) => factor.id}
              columns={[
                {
                  id: "app",
                  header: "Aplicativo",
                  sortable: true,
                  sortValue: (factor) => titleOf(factor),
                  cell: (factor) => {
                    const app = appOf(factor);
                    return (
                      <DataTableTitle
                        title={titleOf(factor)}
                        caption={app ? factor.name : "Escolha o app no menu da linha"}
                        media={
                          app?.logo ? (
                            <span className={styles.appLogo} aria-hidden="true">
                              <Image src={app.logo} alt="" width={18} height={18} unoptimized />
                            </span>
                          ) : (
                            <span className={styles.appLogo} aria-hidden="true">
                              <ShieldCheckIcon weight="duotone" />
                            </span>
                          )
                        }
                      />
                    );
                  },
                },
                { id: "kind", header: "Tipo", hideBelow: "md", cell: () => <span className={styles.muted}>Código de 6 dígitos</span> },
                { id: "status", header: "Situação", cell: () => <DataTableStatus tone="success">Ativo</DataTableStatus> },
                { id: "created", header: "Cadastrado em", sortable: true, sortValue: (factor) => factor.createdAt, cell: (factor) => <DataTableDate iso={factor.createdAt.slice(0, 10)} /> },
              ]}
              actions={(factor) => {
                const app = appOf(factor);
                const title = titleOf(factor);
                return (
                  <DropdownMenu
                    label={`Opções de ${title}`}
                    triggerLabel={`Mais opções de ${title}`}
                    icon={<DotsThreeIcon weight="bold" />}
                    size="sm"
                    sections={[
                      {
                        id: "app",
                        label: "Aplicativo",
                        items: authenticatorApps.map((option) => ({
                          id: option.id,
                          label: option.label,
                          media: option.logo ? <Image src={option.logo} alt="" width={18} height={18} unoptimized /> : <ShieldCheckIcon aria-hidden="true" />,
                          selected: app?.id === option.id,
                          onSelect: () => void chooseApp(factor.id, option.id),
                        })),
                      },
                      { id: "remover", items: [{ id: "remover", label: "Remover autenticador", icon: TrashIcon, tone: "danger", onSelect: () => setRemoving(factor) }] },
                    ]}
                  />
                );
              }}
            />
          )}
        </div>
      </SettingsTopic>

      <ConfirmDialog
        open={removing !== null}
        pending={busy}
        title={`Remover ${removing?.name ?? "o autenticador"}?`}
        description="A conta volta a entrar só com a senha. Se a senha vazar, não há segunda barreira."
        confirmLabel="Remover"
        pendingLabel="Removendo"
        onClose={() => setRemoving(null)}
        onConfirm={() => void remove()}
      />
    </>
  );
}
