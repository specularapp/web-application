"use client";

import { CheckIcon, CopySimpleIcon, LinkIcon, LinkSimpleIcon, XIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { formWindow, FormWindowPart as Part } from "@/components/ui/form-window";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import { SettingsPage, SettingsTopic } from "@/features/settings/components/settings-page";
import { callAction } from "@/lib/action";
import { connectChannelAction, disconnectChannelAction, startChannelOAuthAction } from "../actions";
import type { ChannelKind } from "../meta";
import type { ChannelConnection } from "../service";
import styles from "./channels-settings.module.css";

type ChannelInfo = { channel: ChannelKind; label: string; logo: string; description: string; idLabel: string; idHint: string; tokenHint: string };

const channels: ChannelInfo[] = [
  {
    channel: "whatsapp",
    label: "WhatsApp",
    logo: "networks/whatsapp",
    description: "Receber e mandar mensagens pelo número da WhatsApp Cloud API",
    idLabel: "ID do número de telefone",
    idHint: "No painel da Meta: WhatsApp, Configuração da API, ID do número de telefone.",
    tokenHint: "Use um token permanente de usuário do sistema, com whatsapp_business_messaging.",
  },
  {
    channel: "instagram",
    label: "Instagram",
    logo: "networks/instagram",
    description: "Receber e responder directs da conta profissional",
    idLabel: "ID da conta do Instagram",
    idHint: "No painel da Meta: Instagram, Configuração da API com login do Instagram, ID da conta.",
    tokenHint: "O token gerado para a conta, com instagram_business_basic e instagram_business_manage_messages.",
  },
  {
    channel: "messenger",
    label: "Messenger",
    logo: "networks/facebook",
    description: "Receber e responder mensagens da página do Facebook",
    idLabel: "ID da página",
    idHint: "Na página do Facebook: Sobre, Transparência da página, ID da página.",
    tokenHint: "Um token de página com pages_messaging e pages_manage_metadata.",
  },
];

type Row = ChannelInfo & { connection: ChannelConnection | null };

/** O resultado do login da Meta, que volta pela URL da página. */
export type OAuthOutcome = { status: "conectado" | "erro"; channel: ChannelKind | null; reason: string | null };

export type ChannelsSettingsProps = {
  connections: ChannelConnection[];
  canManage: boolean;
  webhookUrl: string;
  oauthRedirectUrl: string;
  metaReady: boolean;
  loginReady: Record<ChannelKind, boolean>;
  outcome: OAuthOutcome | null;
  ai: AiUsage;
};

const expiryFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });

// Os canais de mensagem da equipe (2026-12-06, a pedido: "conectar WhatsApp e Instagram de verdade às automações"):
// a tabela com os canais, a logo real, a situação e a conta conectada. Desde 2026-12-07 conectar é, de preferência,
// pelo login da Meta (o servidor troca o código e descobre o número, a conta ou a página); colar o id e o token segue
// como alternativa, conferidos na Meta antes de guardar, e o token nunca volta para a tela. Embaixo, o que colar no
// painel da Meta: o endereço do webhook, o de retorno do login e se o ambiente tem os segredos.
export function ChannelsSettings({ connections, canManage, webhookUrl, oauthRedirectUrl, metaReady, loginReady, outcome, ai }: ChannelsSettingsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState<ChannelInfo | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState<ChannelKind | null>(null);
  const rows: Row[] = channels.map((info) => ({ ...info, connection: connections.find((entry) => entry.channel === info.channel) ?? null }));

  /* O login da Meta volta para cá com o resultado na URL: avisa uma vez e limpa o endereço. */
  useEffect(() => {
    if (!outcome) return;
    const label = channels.find((info) => info.channel === outcome.channel)?.label ?? "Canal";
    if (outcome.status === "conectado") toast({ title: `${label} conectado`, description: "As mensagens passam a chegar na caixa de entrada e nas automações.", tone: "success" });
    else toast({ title: "Não deu para conectar", description: outcome.reason ?? "O login da Meta não terminou.", tone: "danger" });
    router.replace("/configuracoes/integracoes/canais", { scroll: false });
  }, [outcome, router, toast]);

  const login = async (row: Row) => {
    setRedirecting(row.channel);
    const result = await callAction(startChannelOAuthAction({ channel: row.channel }));
    if (!result.ok) {
      setRedirecting(null);
      toast({ title: "Não deu para abrir o login da Meta", description: result.error, tone: "danger" });
      return;
    }
    window.location.assign(result.url);
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Endereço copiado", description: text, tone: "success" });
    } catch {
      toast({ title: "Não deu para copiar", description: text, tone: "warning" });
    }
  };

  const disconnect = async () => {
    if (!removing) return;
    setBusy(true);
    const result = await callAction(disconnectChannelAction({ channel: removing.channel }));
    setBusy(false);
    if (!result.ok) {
      toast({ title: "Não deu para desconectar", description: result.error, tone: "danger" });
      return;
    }
    toast({ title: `${removing.label} desconectado`, description: "As automações deixam de mandar e receber por ele.", tone: "neutral" });
    setRemoving(null);
    router.refresh();
  };

  const columns: DataTableColumn<Row>[] = [
    {
      id: "channel",
      header: "Canal",
      cell: (row) => <DataTableTitle title={row.label} caption={row.description} media={<BrandIcon name={row.logo} color className={styles.logo} />} />,
    },
    { id: "status", header: "Situação", cell: (row) => <DataTableStatus tone={row.connection ? "success" : "neutral"}>{row.connection ? "Conectado" : "Não conectado"}</DataTableStatus> },
    {
      id: "account",
      header: "Conta",
      hideBelow: "md",
      cell: (row) =>
        row.connection ? (
          <span className={styles.account}>
            <span>{row.connection.displayName}</span>
            <span className={styles.muted}>
              {row.connection.authMethod === "oauth" ? "Pelo login da Meta" : "Token colado"}
              {row.connection.tokenExpiresAt ? `, renova até ${expiryFormatter.format(new Date(row.connection.tokenExpiresAt))}` : ""}
            </span>
          </span>
        ) : (
          <span className={styles.muted}>—</span>
        ),
    },
    { id: "since", header: "Conectado em", hideBelow: "lg", cell: (row) => (row.connection ? <DataTableDate iso={row.connection.connectedAt.slice(0, 10)} /> : <span className={styles.muted}>—</span>) },
  ];

  return (
    <SettingsPage ai={ai}>
      <DataTable
        label="Canais de mensagem"
        rows={rows}
        rowKey={(row) => row.channel}
        columns={columns}
        actions={(row) =>
          canManage ? (
            <span className={styles.rowActions}>
              {loginReady[row.channel] && (
                <Button variant={row.connection ? "ghost" : "outline"} size="sm" radius="md" iconStart={<LinkIcon />} loading={redirecting === row.channel} disabled={redirecting !== null} onClick={() => void login(row)}>
                  {row.connection ? "Reconectar" : "Conectar com a Meta"}
                </Button>
              )}
              <Button variant={loginReady[row.channel] || row.connection ? "ghost" : "outline"} size="sm" radius="md" iconStart={loginReady[row.channel] ? undefined : <LinkIcon />} disabled={redirecting !== null} onClick={() => setEditing(row)}>
                {loginReady[row.channel] ? "Usar token" : row.connection ? "Reconectar" : "Conectar"}
              </Button>
              {row.connection && (
                <IconButton label={`Desconectar ${row.label}`} variant="ghost" size="sm" onClick={() => setRemoving(row)}>
                  <XIcon />
                </IconButton>
              )}
            </span>
          ) : null
        }
      />
      {!canManage && (
        <Text variant="footnote" tone="secondary">
          Só o dono e os administradores do time conectam canais.
        </Text>
      )}

      <SettingsTopic title="Webhook da Meta">
        <Text variant="footnote" tone="secondary" className={styles.lead}>
          Para as mensagens chegarem à caixa de entrada e às automações, cadastre este endereço no painel do app da Meta (WhatsApp, Instagram e Messenger, em Webhooks), com o mesmo token de
          verificação definido em META_VERIFY_TOKEN, e assine <strong>messages</strong> no WhatsApp, <strong>messages</strong> e <strong>messaging_seen</strong> no Instagram e{" "}
          <strong>messages</strong>, <strong>message_deliveries</strong> e <strong>message_reads</strong> no Messenger.
        </Text>
        <div className={styles.webhook}>
          <LinkSimpleIcon aria-hidden="true" className={styles.webhookGlyph} />
          <code className={styles.webhookUrl}>{webhookUrl}</code>
          <Button variant="outline" size="sm" radius="md" iconStart={<CopySimpleIcon />} onClick={() => void copy(webhookUrl)}>
            Copiar
          </Button>
        </div>
        <Text variant="caption1" tone={metaReady ? "secondary" : "danger"}>
          {metaReady
            ? "Este ambiente já tem o segredo do app e o token de verificação: a Meta consegue verificar o endereço."
            : "Falta configurar META_APP_SECRET e META_VERIFY_TOKEN neste ambiente: sem eles, a Meta não verifica o endereço e nenhuma mensagem chega."}
        </Text>
      </SettingsTopic>

      <SettingsTopic title="Login da Meta">
        <Text variant="footnote" tone="secondary" className={styles.lead}>
          Para conectar pelo login da Meta, cadastre este endereço como URI de redirecionamento do OAuth válida no Login do Facebook para empresas e no login do Instagram, no painel do app.
        </Text>
        <div className={styles.webhook}>
          <LinkSimpleIcon aria-hidden="true" className={styles.webhookGlyph} />
          <code className={styles.webhookUrl}>{oauthRedirectUrl}</code>
          <Button variant="outline" size="sm" radius="md" iconStart={<CopySimpleIcon />} onClick={() => void copy(oauthRedirectUrl)}>
            Copiar
          </Button>
        </div>
        <Text variant="caption1" tone="secondary">
          {channels
            .map((info) => `${info.label}: ${loginReady[info.channel] ? "pronto" : "falta configurar"}`)
            .join(". ")}
          .
        </Text>
      </SettingsTopic>

      {editing && (
        <ConnectDialog
          info={editing}
          connected={rows.find((row) => row.channel === editing.channel)?.connection ?? null}
          onClose={() => setEditing(null)}
          onSaved={(connection) => {
            setEditing(null);
            toast({ title: `${editing.label} conectado`, description: connection.displayName, tone: "success" });
            router.refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        pending={busy}
        title={`Desconectar ${removing?.label ?? "o canal"}?`}
        description="As automações deixam de receber e de mandar mensagens por ele. O token guardado é apagado."
        confirmLabel="Desconectar"
        pendingLabel="Desconectando"
        onClose={() => setRemoving(null)}
        onConfirm={() => void disconnect()}
      />
    </SettingsPage>
  );
}

function ConnectDialog({ info, connected, onClose, onSaved }: { info: ChannelInfo; connected: ChannelConnection | null; onClose: () => void; onSaved: (connection: ChannelConnection) => void }) {
  const title = `${connected ? "Reconectar" : "Conectar"} ${info.label}`;
  return (
    <Dialog open onClose={onClose} label={title} size="xl" surface="solid" focusOnOpen={false} className={formWindow.window}>
      <ConnectForm info={info} connected={connected} title={title} onClose={onClose} onSaved={onSaved} />
    </Dialog>
  );
}

function ConnectForm({ info, connected, title, onClose, onSaved }: { info: ChannelInfo; connected: ChannelConnection | null; title: string; onClose: () => void; onSaved: (connection: ChannelConnection) => void }) {
  const titleId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [externalId, setExternalId] = useState(connected?.externalId ?? "");
  const [accountId, setAccountId] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(connectChannelAction({ channel: info.channel, externalId, accountId, token }));
    setSaving(false);
    if (!result.ok) return setError({ message: result.error, field: result.field });
    onSaved(result.connection);
  };

  useFloatingActionsRegistration({
    primary: { label: saving ? "Conferindo" : "Conectar", loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: onClose },
  });

  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);

  return (
    <form ref={form} className={formWindow.formCard} aria-labelledby={titleId} noValidate onSubmit={(event) => void save(event)}>
      <div className={formWindow.head}>
        <header className={formWindow.cardHead}>
          <BrandIcon name={info.logo} color className={styles.logo} />
          <Text as="h2" id={titleId} variant="callout" weight="semibold" truncate className={formWindow.cardTitle}>
            {title}
          </Text>
          <IconButton label="Fechar" variant="ghost" size="sm" disabled={saving} onClick={onClose}>
            <XIcon />
          </IconButton>
        </header>
      </div>

      <div className={formWindow.body}>
        <Part number={1} title="Conta" hint="Qual número ou conta da Meta">
          <Field label={info.idLabel} required error={fieldError("externalId")}>
            <Input size="sm" inputMode="numeric" value={externalId} maxLength={30} placeholder="Ex.: 109876543210987" autoComplete="off" disabled={saving} invalid={Boolean(fieldError("externalId"))} onChange={(event) => setExternalId(event.target.value.replace(/\D/g, ""))} />
          </Field>
          <Text variant="caption1" tone="secondary">
            {info.idHint}
          </Text>
          {info.channel === "whatsapp" && (
            <>
              <Field label="ID da conta do WhatsApp Business" error={fieldError("accountId")}>
                <Input size="sm" inputMode="numeric" value={accountId} maxLength={30} placeholder="Opcional, para os modelos aprovados" autoComplete="off" disabled={saving} invalid={Boolean(fieldError("accountId"))} onChange={(event) => setAccountId(event.target.value.replace(/\D/g, ""))} />
              </Field>
              <Text variant="caption1" tone="secondary">
                No painel da Meta: WhatsApp, Configuração da API, ID da conta do WhatsApp Business. Sem ele, a caixa de entrada não lista os modelos.
              </Text>
            </>
          )}
        </Part>
        <Part number={2} title="Acesso" hint="Conferido na Meta antes de guardar">
          <Field label="Token de acesso" required error={fieldError("token")}>
            <PasswordInput size="sm" value={token} autoComplete="off" placeholder={connected ? "Cole um token novo para reconectar" : "Cole o token"} disabled={saving} invalid={Boolean(fieldError("token"))} onChange={(event) => setToken(event.target.value)} />
          </Field>
          <Text variant="caption1" tone="secondary">
            {info.tokenHint} Ele é guardado cifrado e não aparece de novo.
          </Text>
        </Part>
        {error && !error.field && (
          <Text variant="footnote" tone="danger" role="alert" className={formWindow.alert}>
            {error.message}
          </Text>
        )}
      </div>

      <footer className={formWindow.cardFoot}>
        <Button type="button" variant="ghost" size="sm" radius="md" disabled={saving} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!externalId || token.trim().length < 20}>
          {saving ? "Conferindo" : "Conectar"}
        </Button>
      </footer>
    </form>
  );
}
