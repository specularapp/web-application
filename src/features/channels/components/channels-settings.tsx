"use client";

import { ArrowCounterClockwiseIcon, CalendarBlankIcon, CardsIcon, ChatsCircleIcon, CheckIcon, ClockIcon, InfoIcon, KeyIcon, LinkIcon, TableIcon, XIcon } from "@/components/ui/icon";
import { formatDistanceStrict, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { SegmentedWindow, WindowFields, WindowIdentity, type WindowAction } from "@/components/ui/segmented-window";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import cards from "@/features/integrations/components/integrations.module.css";
/* A tabela de endereços com o copiar é a mesma do registro de DNS da janela de domínio. */
import { SettingsPage } from "@/features/settings/components/settings-page";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { slugify } from "@/lib/utils/slug";
import { channelConnectedAction, connectChannelAction, connectWhatsAppSignupAction, disconnectChannelAction, startChannelOAuthAction } from "../actions";
import type { ChannelKind } from "../meta";
import type { ChannelConnection } from "../service";
import styles from "./channels-settings.module.css";
import { useEmbeddedSignup, type EmbeddedSignupConfig } from "./use-embedded-signup";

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
type View = "table" | "cards";

/** O resultado do login da Meta, que volta pela URL da página. */
export type OAuthOutcome = { status: "conectado" | "erro"; channel: ChannelKind | null; reason: string | null };

export type ChannelsSettingsProps = {
  connections: ChannelConnection[];
  canManage: boolean;
  loginReady: Record<ChannelKind, boolean>;
  embeddedSignup: EmbeddedSignupConfig | null;
  outcome: OAuthOutcome | null;
  ai: AiUsage;
};

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" });
const dayLabel = (iso: string) => dateFormatter.format(new Date(iso));
const ago = (iso: string) => formatDistanceStrict(parseISO(iso), new Date(), { addSuffix: true, locale: ptBR });

/**
 * Os canais de mensagem da equipe (2026-12-06; refeita em 2026-12-07 no padrão das outras páginas de configurações, a
 * pedido: "precisa ficar igual as páginas que temos em configurações, tire tantos textos"). A busca e a tabela ou os cartões (sempre no celular) com a logo, a
 * situação, a conta e a data; o clique na linha abre a janela em segmentos do canal, com a conta conectada e os
 * endereços para colar no painel da Meta, e as ações (login da Meta, token, desconectar) na coluna e no "…" da linha.
 */
export function ChannelsSettings({ connections, canManage, loginReady, embeddedSignup, outcome, ai }: ChannelsSettingsProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [openChannel, setOpenChannel] = useState<ChannelKind | null>(null);
  const [segment, setSegment] = useState("account");
  const [removing, setRemoving] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [redirecting, setRedirecting] = useState<ChannelKind | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("table");
  const mobile = useMediaQuery(MOBILE_QUERY);
  const asTable = view === "table" && !mobile;
  const rows: Row[] = channels.map((info) => ({ ...info, connection: connections.find((entry) => entry.channel === info.channel) ?? null }));
  const opened = rows.find((row) => row.channel === openChannel) ?? null;
  const term = slugify(query, 80);
  const visible = term ? rows.filter((row) => slugify(`${row.label} ${row.connection?.displayName ?? ""}`, 200).includes(term)) : rows;

  /* O login da Meta volta para cá com o resultado na URL: avisa uma vez e limpa o endereço. */
  useEffect(() => {
    if (!outcome) return;
    const label = channels.find((info) => info.channel === outcome.channel)?.label ?? "Canal";
    if (outcome.status === "conectado") toast({ title: `${label} conectado`, description: "As mensagens passam a chegar na caixa de entrada.", tone: "success" });
    else toast({ title: "Não deu para conectar", description: outcome.reason ?? "O login da Meta não terminou.", tone: "danger" });
    router.replace("/configuracoes/integracoes/canais", { scroll: false });
  }, [outcome, router, toast]);

  const signup = useEmbeddedSignup(canManage ? embeddedSignup : null);

  /* WhatsApp pelo cadastro incorporado: o popup da Meta abre no clique e o código vai para o servidor. */
  const connectWhatsApp = () => {
    setRedirecting("whatsapp");
    const opened = signup.launch((outcome) => {
      if (outcome.status !== "code") {
        setRedirecting(null);
        if (outcome.status === "error") toast({ title: "O cadastro do WhatsApp parou", description: outcome.message, tone: "danger" });
        else toast({ title: "Cadastro do WhatsApp não terminou", description: "Nada foi conectado. Quando quiser, abra de novo e vá até o fim.", tone: "neutral" });
        return;
      }
      void callAction(connectWhatsAppSignupAction({ code: outcome.code, ...outcome.session })).then(async (result) => {
        if (!result.ok) {
          /* A resposta pode falhar depois de a conexão ser guardada (tempo esgotado, rede): antes do erro, pergunta. */
          const check = await callAction(channelConnectedAction({ channel: "whatsapp" }));
          setRedirecting(null);
          if (check.ok && check.connection) {
            toast({ title: "WhatsApp conectado", description: check.connection.displayName, tone: "success" });
            router.refresh();
            return;
          }
          toast({ title: "Não deu para conectar o WhatsApp", description: result.error, tone: "danger" });
          return;
        }
        setRedirecting(null);
        toast({ title: "WhatsApp conectado", description: result.connection.coexistence ? `${result.connection.displayName}: o app do celular segue funcionando junto.` : result.connection.displayName, tone: "success" });
        router.refresh();
      });
    });
    if (!opened) {
      setRedirecting(null);
      toast({ title: "A Meta ainda está carregando", description: "Espere um instante e clique de novo.", tone: "warning" });
    }
  };

  const login = async (row: Row) => {
    if (row.channel === "whatsapp" && embeddedSignup) return connectWhatsApp();
    setRedirecting(row.channel);
    const result = await callAction(startChannelOAuthAction({ channel: row.channel }));
    if (!result.ok) {
      setRedirecting(null);
      toast({ title: "Não deu para abrir o login da Meta", description: result.error, tone: "danger" });
      return;
    }
    window.location.assign(result.url);
  };

  const open = (row: Row, to = "account") => {
    setSegment(to);
    setOpenChannel(row.channel);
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

  /* As ações da coluna da janela: o login da Meta e o desconectar. O token mora na aba Conectar da própria janela. */
  const actionsOf = (row: Row): WindowAction[] => {
    if (!canManage) return [];
    const connectLabel = row.connection ? "Reconectar" : "Conectar";
    return [
      ...(loginReady[row.channel]
        ? [{ label: redirecting === row.channel ? "Abrindo a Meta" : row.channel === "whatsapp" && embeddedSignup ? `${connectLabel} WhatsApp` : `${connectLabel} com a Meta`, icon: LinkIcon, disabled: redirecting !== null, onClick: () => void login(row) }]
        : []),
      ...(row.connection ? [{ label: "Desconectar", icon: XIcon, tone: "danger" as const, onClick: () => setRemoving(row) }] : []),
    ];
  };

  /* No "…" da linha, as mesmas ações. Com o login da Meta pronto, conectar é só por ele; sem ele, o token abre a
     janela já na aba Conectar. */
  const menuOf = (row: Row) => {
    if (!canManage) return null;
    const [first, ...rest] = actionsOf(row);
    const token: WindowAction | null = loginReady[row.channel] ? null : { label: row.connection ? "Reconectar" : "Conectar", icon: KeyIcon, disabled: redirecting !== null, onClick: () => open(row, "connect") };
    const actions = token ? (first && first.tone !== "danger" ? [first, token, ...rest] : [token, ...(first ? [first] : []), ...rest]) : [...(first ? [first] : []), ...rest];
    if (actions.length === 0) return null;
    const sections: DropdownSection[] = [
      { id: "actions", items: actions.filter((action) => action.tone !== "danger").map((action) => ({ id: action.label, label: action.label, icon: action.icon, disabled: action.disabled, onSelect: action.onClick })) },
      { id: "danger", items: actions.filter((action) => action.tone === "danger").map((action) => ({ id: action.label, label: action.label, icon: action.icon, tone: "danger" as const, onSelect: action.onClick })) },
    ].filter((section) => section.items.length > 0);
    return <DropdownMenu label={`Ações de ${row.label}`} triggerLabel={`Abrir ações de ${row.label}`} size="sm" sections={sections} />;
  };

  const empty = (
    <EmptyState icon={ChatsCircleIcon} title="Nenhum canal encontrado" description="Nada bateu com a busca. Procure pelo nome do canal ou da conta conectada." size="sm">
      <Button variant="outline" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />} onClick={() => setQuery("")}>
        Limpar busca
      </Button>
    </EmptyState>
  );

  const columns: DataTableColumn<Row>[] = [
    { id: "channel", header: "Canal", cell: (row) => <DataTableTitle title={row.label} media={<BrandIcon name={row.logo} color className={styles.logo} />} /> },
    { id: "status", header: "Situação", cell: (row) => <DataTableStatus tone={row.connection ? "success" : "neutral"}>{row.connection ? "Conectado" : "Não conectado"}</DataTableStatus> },
    { id: "account", header: "Conta", hideBelow: "md", cell: (row) => <span className={row.connection ? undefined : styles.muted}>{row.connection?.displayName ?? "—"}</span> },
    { id: "since", header: "Conectado em", hideBelow: "lg", cell: (row) => (row.connection ? <DataTableDate iso={row.connection.connectedAt.slice(0, 10)} /> : <span className={styles.muted}>—</span>) },
  ];

  return (
    <SettingsPage ai={ai}>
      <PageToolbar
        search={{ value: query, onChange: setQuery, placeholder: "Buscar canal", label: "Buscar canal pelo nome ou pela conta" }}
        view={{ value: view, onChange: (next) => setView(next === "cards" ? "cards" : "table"), label: "Jeito de ver os canais", options: [{ value: "table", label: "Tabela", icon: <TableIcon /> }, { value: "cards", label: "Cartões", icon: <CardsIcon /> }] }}
      />
      {asTable ? (
        <DataTable label="Canais de mensagem" rows={visible} rowKey={(row) => row.channel} columns={columns} onRowClick={(row) => open(row)} actions={menuOf} empty={empty} />
      ) : visible.length === 0 ? (
        empty
      ) : (
        <ul className={cards.grid} aria-label="Canais de mensagem">
          {visible.map((row) => (
            <li key={row.channel}>
              <Card as="article" flush title={row.label} icon={<BrandIcon name={row.logo} color className={styles.logo} />} action={menuOf(row)}>
                <button type="button" className={cards.cardButton} onClick={() => open(row)} aria-label={`Abrir ${row.label}`}>
                  <span className={cards.facts}>
                    <span>{row.connection?.displayName ?? "Nenhuma conta conectada"}</span>
                    {row.connection && <span>{row.connection.authMethod === "oauth" ? "Login da Meta" : "Token"}</span>}
                  </span>
                  <span className={cards.foot}>
                    <span className={cards.when}>{row.connection ? `Desde ${dayLabel(row.connection.connectedAt)}` : "Sem conexão"}</span>
                    <Badge tone={row.connection ? "success" : "neutral"} size="sm">
                      {row.connection ? "Conectado" : "Não conectado"}
                    </Badge>
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {!canManage && (
        <Text variant="footnote" tone="secondary">
          Só o dono e os administradores conectam canais.
        </Text>
      )}

      {opened && (
        <ChannelWindow
          row={opened}
          loginReady={loginReady[opened.channel]}
          canManage={canManage}
          actions={actionsOf(opened)}
          connecting={redirecting === opened.channel}
          onLogin={() => void login(opened)}
          segment={segment}
          onSegmentChange={setSegment}
          onClose={() => setOpenChannel(null)}
          onSaved={(connection) => {
            toast({ title: `${opened.label} conectado`, description: connection.displayName, tone: "success" });
            setSegment("account");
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
 * e os segmentos **Conta**, com o que está conectado, e, para quem gerencia, **Conectar** (2026-12-07, a pedido: "o
 * conectar não precisa abrir um modal novo, precisa ser apenas uma nova aba"). Conectado, a janela volta para a Conta.
 *
 * Com o login da Meta pronto no ambiente, conectar é só pelo login (2026-12-11, a pedido: "na Kommo eu só colocava o
 * número, sem id e sem o token"): a aba explica e abre o cadastro da Meta, e o token é gerado lá. O formulário de ID e
 * token só aparece onde o login não está configurado. Os endereços para o painel da Meta (webhook, retorno, exclusão)
 * saíram da tela (2026-12-11, a pedido: "essas rotas não precisam ficar de cara para os clientes"); moram em
 * `src/docs/setup.md`.
 */
function ChannelWindow({
  row,
  loginReady,
  canManage,
  actions,
  connecting,
  onLogin,
  segment,
  onSegmentChange,
  onClose,
  onSaved,
}: {
  row: Row;
  loginReady: boolean;
  canManage: boolean;
  actions: WindowAction[];
  connecting: boolean;
  onLogin: () => void;
  segment: string;
  onSegmentChange: (id: string) => void;
  onClose: () => void;
  onSaved: (connection: ChannelConnection) => void;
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
                ...(connection.coexistence ? [{ label: "App do celular", value: "Segue funcionando junto (coexistência)", span: 2 as const }] : []),
                { label: row.idLabel, value: <code>{connection.externalId}</code>, span: 2 },
                { label: "Conectado em", value: dayLabel(connection.connectedAt), span: 2 },
                ...(connection.tokenExpiresAt ? [{ label: "Token vale até", value: dayLabel(connection.tokenExpiresAt), span: 2 as const }] : []),
              ]
            : [{ label: "Situação", value: "Não conectado", span: "total" }],
        },
      ]}
    />
  );

  const connect = loginReady ? <MetaConnect info={row} connected={connection} connecting={connecting} onLogin={onLogin} /> : <ConnectForm info={row} connected={connection} onSaved={onSaved} />;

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
        ...(canManage ? [{ id: "connect", label: connection ? "Reconectar" : "Conectar", icon: KeyIcon, content: connect }] : []),
      ]}
      segment={segment}
      onSegmentChange={onSegmentChange}
      actions={actions.length > 0 ? actions : undefined}
    />
  );
}

/* O que cada canal diz na aba Conectar quando o login da Meta está pronto. */
const loginCopy: Record<ChannelKind, string> = {
  whatsapp: "A Meta abre numa janela: você entra com a conta do Facebook da empresa, escolhe a conta do WhatsApp Business e o número. O número continua funcionando no app WhatsApp Business do celular, e as conversas passam a chegar aqui também.",
  instagram: "A Meta abre numa janela: você entra e escolhe o perfil profissional do Instagram. As mensagens diretas passam a chegar aqui.",
  messenger: "A Meta abre numa janela: você entra e escolhe a página do Facebook. As mensagens da página passam a chegar aqui.",
};

/** A aba Conectar com o login da Meta: o que acontece e o botão. Nenhum ID nem token para colar. */
function MetaConnect({ info, connected, connecting, onLogin }: { info: ChannelInfo; connected: ChannelConnection | null; connecting: boolean; onLogin: () => void }) {
  return (
    <div className={styles.connect}>
      <Text variant="footnote" tone="secondary">
        {loginCopy[info.channel]}
      </Text>
      <div className={styles.connectFoot}>
        <Button size="sm" radius="md" iconStart={<LinkIcon />} loading={connecting} disabled={connecting} onClick={onLogin}>
          {connecting ? "Abrindo a Meta" : `${connected ? "Reconectar" : "Conectar"} com a Meta`}
        </Button>
      </div>
    </div>
  );
}

/** O ID e o token do canal na aba Conectar da janela. O token é conferido na Meta antes de ser guardado. */
function ConnectForm({ info, connected, onSaved }: { info: ChannelInfo; connected: ChannelConnection | null; onSaved: (connection: ChannelConnection) => void }) {
  const [externalId, setExternalId] = useState(connected?.externalId ?? "");
  const [accountId, setAccountId] = useState("");
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(connectChannelAction({ channel: info.channel, externalId, accountId, token }));
    setSaving(false);
    if (!result.ok) return setError({ message: result.error, field: result.field });
    onSaved(result.connection);
  };

  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);

  return (
    <form className={styles.connect} aria-label={`${connected ? "Reconectar" : "Conectar"} ${info.label}`} noValidate onSubmit={(event) => void save(event)}>
      <Field label={info.idLabel} required error={fieldError("externalId")}>
        <Input size="sm" inputMode="numeric" value={externalId} maxLength={30} placeholder="Ex.: 109876543210987" autoComplete="off" disabled={saving} invalid={Boolean(fieldError("externalId"))} onChange={(event) => setExternalId(event.target.value.replace(/\D/g, ""))} />
      </Field>
      <Text variant="caption1" tone="secondary">
        {info.idHint}
      </Text>
      {info.channel === "whatsapp" && (
        <Field label="ID da conta do WhatsApp Business" error={fieldError("accountId")}>
          <Input size="sm" inputMode="numeric" value={accountId} maxLength={30} placeholder="Opcional, para os modelos aprovados" autoComplete="off" disabled={saving} invalid={Boolean(fieldError("accountId"))} onChange={(event) => setAccountId(event.target.value.replace(/\D/g, ""))} />
        </Field>
      )}
      <Field label="Token de acesso" required error={fieldError("token")}>
        <PasswordInput size="sm" value={token} autoComplete="off" placeholder={connected ? "Cole um token novo para reconectar" : "Cole o token"} disabled={saving} invalid={Boolean(fieldError("token"))} onChange={(event) => setToken(event.target.value)} />
      </Field>
      <Text variant="caption1" tone="secondary">
        {info.tokenHint} Fica guardado cifrado.
      </Text>
      {error && !error.field && (
        <Text variant="footnote" tone="danger" role="alert">
          {error.message}
        </Text>
      )}
      <div className={styles.connectFoot}>
        <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!externalId || token.trim().length < 20}>
          {saving ? "Conferindo" : "Conectar"}
        </Button>
      </div>
    </form>
  );
}
