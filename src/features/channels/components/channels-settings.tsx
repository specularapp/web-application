"use client";

import { CheckIcon, CopySimpleIcon, LinkIcon, LinkSimpleIcon, XIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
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
import { connectChannelAction, disconnectChannelAction } from "../actions";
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
];

type Row = ChannelInfo & { connection: ChannelConnection | null };

export type ChannelsSettingsProps = { connections: ChannelConnection[]; canManage: boolean; webhookUrl: string; metaReady: boolean; ai: AiUsage };

// Os canais de mensagem da equipe (2026-12-06, a pedido: "conectar WhatsApp e Instagram de verdade às automações"):
// a tabela com os dois canais, a logo real, a situação e a conta conectada; conectar abre a janela de formulário da
// casa com o id e o token (conferidos na Meta antes de guardar, e o token nunca volta para a tela); e embaixo o que
// colar no painel da Meta para as mensagens chegarem: o endereço do webhook e o token de verificação do ambiente.
export function ChannelsSettings({ connections, canManage, webhookUrl, metaReady, ai }: ChannelsSettingsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [editing, setEditing] = useState<ChannelInfo | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const rows: Row[] = channels.map((info) => ({ ...info, connection: connections.find((entry) => entry.channel === info.channel) ?? null }));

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
    { id: "account", header: "Conta", hideBelow: "md", cell: (row) => <span className={styles.muted}>{row.connection?.displayName ?? "—"}</span> },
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
              <Button variant={row.connection ? "ghost" : "outline"} size="sm" radius="md" iconStart={<LinkIcon />} onClick={() => setEditing(row)}>
                {row.connection ? "Reconectar" : "Conectar"}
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
          Para as mensagens chegarem às automações, cadastre este endereço no painel do seu app da Meta (WhatsApp e Instagram, em Webhooks), com o mesmo token de verificação definido em
          META_VERIFY_TOKEN, e assine o campo <strong>messages</strong>.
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
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(connectChannelAction({ channel: info.channel, externalId, token }));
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
