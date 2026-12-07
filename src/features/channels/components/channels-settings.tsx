"use client";

import { CalendarBlankIcon, CheckIcon, ClockIcon, CopySimpleIcon, InfoIcon, KeyIcon, LinkIcon, WebhooksLogoIcon, XIcon } from "@/components/ui/icon";
import { formatDistanceStrict, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { formWindow, FormWindowPart as Part } from "@/components/ui/form-window";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
/* A tabela de endereços com o copiar é a mesma do registro de DNS da janela de domínio. */
import record from "@/features/settings/components/domain-settings.module.css";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { callAction } from "@/lib/action";
import { connectChannelAction, disconnectChannelAction, startChannelOAuthAction } from "../actions";
import type { ChannelKind } from "../meta";
import type { ChannelConnection } from "../service";
import styles from "./channels-settings.module.css";

type ChannelInfo = { channel: ChannelKind; label: string; logo: string; idLabel: string; idHint: string; tokenHint: string };

const channels: ChannelInfo[] = [
  {
    channel: "whatsapp",
    label: "WhatsApp",
    logo: "networks/whatsapp",
    idLabel: "ID do número de telefone",
    idHint: "Em WhatsApp, Configuração da API, no painel da Meta.",
    tokenHint: "Token permanente de usuário do sistema.",
  },
  {
    channel: "instagram",
    label: "Instagram",
    logo: "networks/instagram",
    idLabel: "ID da conta do Instagram",
    idHint: "Em Instagram, Configuração da API, no painel da Meta.",
    tokenHint: "Token gerado para a conta.",
  },
  {
    channel: "messenger",
    label: "Messenger",
    logo: "networks/facebook",
    idLabel: "ID da página",
    idHint: "Na página do Facebook, em Transparência da página.",
    tokenHint: "Token da página.",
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

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const dayLabel = (iso: string) => dateFormatter.format(new Date(iso));
const ago = (iso: string) => formatDistanceStrict(parseISO(iso), new Date(), { addSuffix: true, locale: ptBR });

/**
 * Os canais de mensagem da equipe (2026-12-06; refeita em 2026-12-07 no padrão das outras páginas de configurações, a
 * pedido: "precisa ficar igual as páginas que temos em configurações, tire tantos textos"). A tabela com a logo, a
 * situação, a conta e a data; o clique na linha abre a janela em segmentos do canal, com a conta conectada e os
 * endereços para colar no painel da Meta, e as ações (login da Meta, token, desconectar) na coluna e no "…" da linha.
 */
export function ChannelsSettings({ connections, canManage, webhookUrl, oauthRedirectUrl, metaReady, loginReady, outcome, ai }: ChannelsSettingsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [openChannel, setOpenChannel] = useState<ChannelKind | null>(null);
  const [editing, setEditing] = useState<ChannelInfo | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState<ChannelKind | null>(null);
  const rows: Row[] = channels.map((info) => ({ ...info, connection: connections.find((entry) => entry.channel === info.channel) ?? null }));
  const opened = rows.find((row) => row.channel === openChannel) ?? null;

  /* O login da Meta volta para cá com o resultado na URL: avisa uma vez e limpa o endereço. */
  useEffect(() => {
    if (!outcome) return;
    const label = channels.find((info) => info.channel === outcome.channel)?.label ?? "Canal";
    if (outcome.status === "conectado") toast({ title: `${label} conectado`, description: "As mensagens passam a chegar na caixa de entrada.", tone: "success" });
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
      toast({ title: "Endereço copiado", description: text, tone: "success", feedback: false });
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
    toast({ title: `${removing.label} desconectado`, description: "As mensagens deixam de chegar por ele.", tone: "neutral" });
    setRemoving(null);
    setOpenChannel(null);
    router.refresh();
  };

  /* As mesmas ações no "…" da linha e na coluna da janela. */
  const actionsOf = (row: Row): WindowAction[] => {
    if (!canManage) return [];
    const connectLabel = row.connection ? "Reconectar" : "Conectar";
    return [
      ...(loginReady[row.channel]
        ? [{ label: redirecting === row.channel ? "Abrindo a Meta" : `${connectLabel} com a Meta`, icon: LinkIcon, disabled: redirecting !== null, onClick: () => void login(row) }]
        : []),
      { label: loginReady[row.channel] ? "Usar token" : connectLabel, icon: KeyIcon, disabled: redirecting !== null, onClick: () => setEditing(row) },
      ...(row.connection ? [{ label: "Desconectar", icon: XIcon, tone: "danger" as const, onClick: () => setRemoving(row) }] : []),
    ];
  };

  const menuOf = (row: Row) => {
    const actions = actionsOf(row);
    if (actions.length === 0) return null;
    const sections: DropdownSection[] = [
      { id: "actions", items: actions.filter((action) => action.tone !== "danger").map((action) => ({ id: action.label, label: action.label, icon: action.icon, disabled: action.disabled, onSelect: action.onClick })) },
      { id: "danger", items: actions.filter((action) => action.tone === "danger").map((action) => ({ id: action.label, label: action.label, icon: action.icon, tone: "danger" as const, onSelect: action.onClick })) },
    ].filter((section) => section.items.length > 0);
    return <DropdownMenu label={`Ações de ${row.label}`} triggerLabel={`Abrir ações de ${row.label}`} size="sm" sections={sections} />;
  };

  const columns: DataTableColumn<Row>[] = [
    { id: "channel", header: "Canal", cell: (row) => <DataTableTitle title={row.label} media={<BrandIcon name={row.logo} color className={styles.logo} />} /> },
    { id: "status", header: "Situação", cell: (row) => <DataTableStatus tone={row.connection ? "success" : "neutral"}>{row.connection ? "Conectado" : "Não conectado"}</DataTableStatus> },
    { id: "account", header: "Conta", hideBelow: "md", cell: (row) => <span className={row.connection ? undefined : styles.muted}>{row.connection?.displayName ?? "—"}</span> },
    { id: "since", header: "Conectado em", hideBelow: "lg", cell: (row) => (row.connection ? <DataTableDate iso={row.connection.connectedAt.slice(0, 10)} /> : <span className={styles.muted}>—</span>) },
  ];

  return (
    <SettingsPage ai={ai}>
      <DataTable label="Canais de mensagem" rows={rows} rowKey={(row) => row.channel} columns={columns} onRowClick={(row) => setOpenChannel(row.channel)} actions={menuOf} />
      {!canManage && (
        <Text variant="footnote" tone="secondary">
          Só o dono e os administradores conectam canais.
        </Text>
      )}

      {opened && (
        <ChannelWindow
          row={opened}
          webhookUrl={webhookUrl}
          oauthRedirectUrl={oauthRedirectUrl}
          metaReady={metaReady}
          loginReady={loginReady[opened.channel]}
          actions={actionsOf(opened)}
          onClose={() => setOpenChannel(null)}
          onCopy={(text) => void copy(text)}
        />
      )}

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
        tone="danger"
        title={`Desconectar ${removing?.label ?? "o canal"}?`}
        description="As mensagens deixam de chegar e de sair por ele, e o token guardado é apagado."
        confirmLabel="Desconectar"
        pendingLabel="Desconectando"
        onClose={() => setRemoving(null)}
        onConfirm={() => void disconnect()}
      />
    </SettingsPage>
  );
}

/**
 * Um canal na janela em segmentos, como o domínio e a chave de API: a identidade (a logo, o canal, a conta e a situação)
 * e dois segmentos, **Conta**, com o que está conectado, e **Meta**, com os dois endereços para colar no painel do app.
 */
function ChannelWindow({
  row,
  webhookUrl,
  oauthRedirectUrl,
  metaReady,
  loginReady,
  actions,
  onClose,
  onCopy,
}: {
  row: Row;
  webhookUrl: string;
  oauthRedirectUrl: string;
  metaReady: boolean;
  loginReady: boolean;
  actions: WindowAction[];
  onClose: () => void;
  onCopy: (text: string) => void;
}) {
  const { connection } = row;

  const account = (
    <WindowFields
      sections={[
        {
          fields: connection
            ? [
                { label: "Conta", value: connection.displayName, span: 2, strong: true },
                { label: "Forma", value: connection.authMethod === "oauth" ? "Login da Meta" : "Token", span: 2 },
                { label: row.idLabel, value: <code>{connection.externalId}</code>, span: 2 },
                { label: "Conectado em", value: dayLabel(connection.connectedAt), span: 2 },
                ...(connection.tokenExpiresAt ? [{ label: "Token vale até", value: dayLabel(connection.tokenExpiresAt), span: 2 as const }] : []),
              ]
            : [{ label: "Situação", value: "Não conectado", span: "total" }],
        },
      ]}
    />
  );

  const meta = (
    <section className={record.dns} aria-label="Endereços para o painel da Meta">
      {!metaReady && (
        <Text variant="footnote" className={record.problem}>
          Faltam META_APP_SECRET e META_VERIFY_TOKEN neste ambiente.
        </Text>
      )}
      <dl className={record.dnsTable}>
        {(
          [
            ["Webhook", webhookUrl],
            ["Retorno", oauthRedirectUrl],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <code>{value}</code>
              <IconButton label={`Copiar o endereço de ${label.toLocaleLowerCase("pt-BR")}`} variant="ghost" size="sm" onClick={() => onCopy(value)}>
                <CopySimpleIcon />
              </IconButton>
            </dd>
          </div>
        ))}
      </dl>
      <Text variant="caption1" tone="tertiary">
        {loginReady ? "Login da Meta pronto neste ambiente." : "Login da Meta ainda não configurado neste ambiente."}
      </Text>
    </section>
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Canal"
      title={row.label}
      identity={
        <WindowIdentity
          media={<BrandIcon name={row.logo} color className={styles.logo} />}
          title={row.label}
          lines={
            connection
              ? [
                  { icon: InfoIcon, label: connection.displayName },
                  { icon: ClockIcon, label: `Conectado ${ago(connection.connectedAt)}` },
                ]
              : [{ icon: CalendarBlankIcon, label: "Ainda não conectado" }]
          }
          badges={<DataTableStatus tone={connection ? "success" : "neutral"}>{connection ? "Conectado" : "Não conectado"}</DataTableStatus>}
        />
      }
      segments={[
        { id: "account", label: "Conta", icon: InfoIcon, content: account },
        { id: "meta", label: "Meta", icon: WebhooksLogoIcon, content: meta },
      ]}
      actions={actions.length > 0 ? actions : undefined}
    />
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
            </>
          )}
        </Part>
        <Part number={2} title="Acesso" hint="Conferido na Meta antes de guardar">
          <Field label="Token de acesso" required error={fieldError("token")}>
            <PasswordInput size="sm" value={token} autoComplete="off" placeholder={connected ? "Cole um token novo para reconectar" : "Cole o token"} disabled={saving} invalid={Boolean(fieldError("token"))} onChange={(event) => setToken(event.target.value)} />
          </Field>
          <Text variant="caption1" tone="secondary">
            {info.tokenHint} Fica guardado cifrado.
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
