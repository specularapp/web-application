"use client";

import {
  ArrowClockwiseIcon,
  BriefcaseIcon,
  CalendarBlankIcon,
  CheckIcon,
  ClockCounterClockwiseIcon,
  ClockIcon,
  ChecksIcon,
  CurrencyCircleDollarIcon,
  FileTextIcon,
  FunnelIcon,
  InfoIcon,
  ListChecksIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  SignatureIcon,
  UsersIcon,
  WebhooksLogoIcon,
  XCircleIcon,
  XIcon,
  ArrowsClockwiseIcon,
  CopySimpleIcon,
  EyeIcon,
  KeyIcon,
  PauseIcon,
  PencilSimpleIcon,
  PlayIcon,
  PlusIcon,
  ProhibitIcon,
  TrashIcon,
} from "@/components/ui/icon";
import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { PageToolbar } from "@/components/layout/page-toolbar";
import { useToast } from "@/components/providers/toast-provider";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, DataTableDate, DataTableStatus, DataTableTitle, type DataTableColumn } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { formWindow, FormWindowPart as Part } from "@/components/ui/form-window";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import type { AiUsage } from "@/features/ai/summary";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { callAction } from "@/lib/action";
import {
  createApiKeyAction,
  deleteApiKeyAction,
  loadApiRequestsAction,
  revokeApiKeyAction,
  rotateApiKeyAction,
  setApiKeyEnabledAction,
  updateApiKeyAction,
} from "../actions";
import {
  DEFAULT_RATE_LIMIT,
  MAX_API_KEYS,
  accessCodeLabel,
  apiKeyStatus,
  apiKeyStatusLabel,
  apiScopes,
  scopeLabel,
  type ApiKeyStatus,
  type ApiKeyView,
  type ApiRequestView,
} from "../catalog";
import { ago, ChoicePicker, dateTime, normalize, SecretDialog, useCopy, type ChoiceGroup, type ChoiceShortcut, type SecretReveal } from "./shared";
import styles from "./integrations.module.css";

type StatusFilter = ApiKeyStatus | "all";

const statusTone: Record<ApiKeyStatus, BadgeTone> = { active: "success", paused: "neutral", expired: "warning", revoked: "danger" };

const allScopes = apiScopes.map((scope) => scope.id);
const readScopes = allScopes.filter((scope) => scope.endsWith(":ler"));

const dateOnly = (iso: string) => new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

const curlOf = (baseUrl: string, key = "$SPECULAR_API_KEY") => `curl --request GET "${baseUrl}/clientes?page=1" \\
  --header "Authorization: Bearer ${key}" \\
  --header "Accept: application/json"`;

/**
 * A API da equipe (2026-10-29, a pedido: "integração deixe completo tudo igual temos na Le Ange, crie uma página
 * dedicada para cada"; enxugada em 2026-12-06 nos mesmos princípios de Webhooks, a pedido). A página abre na busca
 * com o filtro de situação e na tabela das chaves com as permissões, a validade, o limite e o último uso; "Nova
 * chave" mora no topo fixo. O alto com o nome, a documentação "Como usar" e as chamadas recentes saíram; as chamadas
 * de cada chave seguem no detalhe dela. O valor da chave aparece uma vez, ao criar e ao renovar.
 */
export function ApiSettings({
  keys: initialKeys,
  requests: initialRequests,
  baseUrl,
  canManage,
  ai,
}: {
  keys: ApiKeyView[];
  requests: ApiRequestView[];
  baseUrl: string;
  canManage: boolean;
  ai: AiUsage;
}) {
  const { toast } = useToast();
  const copy = useCopy();
  const [keys, setKeys] = useState(initialKeys);
  const [requests, setRequests] = useState(initialRequests);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [editing, setEditing] = useState<ApiKeyView | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [reveal, setReveal] = useState<SecretReveal | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "rotate" | "revoke" | "delete"; key: ApiKeyView } | null>(null);
  const [pending, setPending] = useState(false);

  const opened = keys.find((key) => key.id === openId) ?? null;
  const inUse = keys.filter((key) => !key.revokedAt).length;
  const full = inUse >= MAX_API_KEYS;

  const visible = useMemo(() => {
    const search = normalize(query.trim());
    return keys.filter((key) => {
      if (status !== "all" && apiKeyStatus(key) !== status) return false;
      if (!search) return true;
      return normalize([key.name, key.description, key.prefix, ...key.scopes, ...key.scopes.map(scopeLabel)].join(" ")).includes(search);
    });
  }, [keys, query, status]);

  const replace = (next: ApiKeyView) => setKeys((current) => current.map((key) => (key.id === next.id ? next : key)));

  const toggle = async (key: ApiKeyView) => {
    const result = await callAction(setApiKeyEnabledAction({ id: key.id, enabled: !key.enabled }));
    if (!result.ok) {
      toast({ title: key.enabled ? "Não deu para pausar" : "Não deu para reativar", description: result.error, tone: "danger" });
      return;
    }
    replace(result.key);
    toast({ title: result.key.enabled ? "Chave reativada" : "Chave pausada", description: result.key.enabled ? `${key.name} volta a abrir a API.` : `${key.name} recebe 401 até ser reativada.`, tone: "success" });
  };

  const runConfirm = async () => {
    if (!confirm) return;
    const { kind, key } = confirm;
    setPending(true);
    if (kind === "rotate") {
      const result = await callAction(rotateApiKeyAction({ id: key.id }));
      setPending(false);
      if (!result.ok) return toast({ title: "Não deu para renovar", description: result.error, tone: "danger" });
      replace(result.key);
      setConfirm(null);
      setReveal({ title: "Chave renovada", description: result.key.name, secret: result.secret, example: { label: "Exemplo com a chave", code: curlOf(baseUrl, result.secret) } });
      return;
    }
    if (kind === "revoke") {
      const result = await callAction(revokeApiKeyAction({ id: key.id }));
      setPending(false);
      if (!result.ok) return toast({ title: "Não deu para revogar", description: result.error, tone: "danger" });
      replace(result.key);
      setConfirm(null);
      toast({ title: "Chave revogada", description: `${key.name} não abre mais a API.`, tone: "success" });
      return;
    }
    const result = await callAction(deleteApiKeyAction({ id: key.id }));
    setPending(false);
    if (!result.ok) return toast({ title: "Não deu para excluir", description: result.error, tone: "danger" });
    setKeys((current) => current.filter((item) => item.id !== key.id));
    setRequests((current) => current.filter((request) => request.keyId !== key.id));
    if (openId === key.id) setOpenId(null);
    setConfirm(null);
    toast({ title: "Chave excluída", description: key.name, tone: "success" });
  };

  const columns: DataTableColumn<ApiKeyView>[] = [
    { id: "name", header: "Chave", sortable: true, sortValue: (key) => key.name, cell: (key) => <DataTableTitle title={key.name} caption={`${key.prefix}…`} onClick={() => setOpenId(key.id)} /> },
    {
      id: "status",
      header: "Situação",
      sortable: true,
      sortValue: (key) => apiKeyStatus(key),
      cell: (key) => <DataTableStatus tone={statusTone[apiKeyStatus(key)]}>{apiKeyStatusLabel[apiKeyStatus(key)]}</DataTableStatus>,
    },
    {
      id: "scopes",
      header: "Permissões",
      cell: (key) => (
        <Badge tone="neutral" size="sm">
          {key.scopes.length === allScopes.length ? `Todas, ${allScopes.length}` : key.scopes.length === 1 ? scopeLabel(key.scopes[0]) : `${key.scopes.length} permissões`}
        </Badge>
      ),
    },
    {
      id: "expires",
      header: "Validade",
      hideBelow: "md",
      sortable: true,
      sortValue: (key) => key.expiresAt,
      cell: (key) => <span className={styles.muted}>{key.expiresAt ? dateOnly(key.expiresAt) : "Sem prazo"}</span>,
    },
    { id: "limit", header: "Limite", hideBelow: "lg", align: "end", sortable: true, sortValue: (key) => key.rateLimit, cell: (key) => <span className={styles.muted}>{key.rateLimit}/min</span> },
    {
      id: "used",
      header: "Último uso",
      sortable: true,
      sortValue: (key) => key.lastUsedAt,
      cell: (key) => <span className={styles.muted}>{key.lastUsedAt ? ago(key.lastUsedAt) : "Nunca usada"}</span>,
    },
    { id: "created", header: "Criada", hideBelow: "lg", sortable: true, sortValue: (key) => key.createdAt, cell: (key) => <DataTableDate iso={key.createdAt.slice(0, 10)} /> },
  ];

  const menuOf = (key: ApiKeyView) => {
    const revoked = Boolean(key.revokedAt);
    return (
      <DropdownMenu
        label={`Ações de ${key.name}`}
        triggerLabel={`Abrir ações de ${key.name}`}
        size="sm"
        sections={[
          {
            id: "view",
            items: [
              { id: "details", label: "Ver detalhes e uso", icon: EyeIcon, onSelect: () => setOpenId(key.id) },
              { id: "copy", label: "Copiar identificador", icon: CopySimpleIcon, onSelect: () => void copy(key.id) },
            ],
          },
          ...(canManage && !revoked
            ? [
                {
                  id: "manage",
                  items: [
                    { id: "edit", label: "Editar chave", icon: PencilSimpleIcon, onSelect: () => setEditing(key) },
                    { id: "toggle", label: key.enabled ? "Pausar chave" : "Reativar chave", icon: key.enabled ? PauseIcon : PlayIcon, onSelect: () => void toggle(key) },
                    { id: "rotate", label: "Renovar chave", icon: ArrowsClockwiseIcon, onSelect: () => setConfirm({ kind: "rotate", key }) },
                  ],
                },
              ]
            : []),
          ...(canManage
            ? [
                {
                  id: "danger",
                  items: [
                    ...(revoked ? [] : [{ id: "revoke", label: "Revogar chave", icon: ProhibitIcon, tone: "danger" as const, onSelect: () => setConfirm({ kind: "revoke", key }) }]),
                    { id: "delete", label: "Excluir chave", icon: TrashIcon, tone: "danger" as const, onSelect: () => setConfirm({ kind: "delete", key }) },
                  ],
                },
              ]
            : []),
        ]}
      />
    );
  };

  const filterSections: DropdownSection[] = [
    {
      id: "status",
      label: "Situação",
      items: (["all", "active", "paused", "expired", "revoked"] as const).map((value) => ({
        id: `status-${value}`,
        label: value === "all" ? `Todas, ${keys.length}` : `${apiKeyStatusLabel[value]}s, ${keys.filter((key) => apiKeyStatus(key) === value).length}`,
        selected: status === value,
        keepOpen: true,
        onSelect: () => setStatus(value),
      })),
    },
  ];

  return (
    <SettingsPage ai={ai}>
      {canManage && (
        <HeaderSlot position="action">
          <HeaderAction label="Nova chave" full icon={PlusIcon} disabled={full} onClick={() => setEditing("new")} />
        </HeaderSlot>
      )}

      {!canManage ? (
        <Text variant="footnote" tone="secondary">
          Só o dono e os administradores do time veem e criam chaves de API.
        </Text>
      ) : keys.length === 0 ? (
        <div className={styles.empty}>
          <EmptyState icon={KeyIcon} title="Nenhuma chave de API" description="Crie uma chave para outro sistema (planilha, painel, automação) ler e escrever os dados da equipe.">
            <Button size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => setEditing("new")}>
              Criar chave
            </Button>
          </EmptyState>
        </div>
      ) : (
        <>
          <PageToolbar
            search={{ value: query, onChange: setQuery, placeholder: "Buscar chave", label: "Buscar chave pelo nome, prefixo ou permissão" }}
            filters={filterSections}
            activeFilters={status === "all" ? [] : [{ id: "status", label: `${apiKeyStatusLabel[status]}s`, icon: KeyIcon, onClear: () => setStatus("all") }]}
          />
          <DataTable
            label="Chaves de API"
            rows={visible}
            rowKey={(key) => key.id}
            columns={columns}
            onRowClick={(key) => setOpenId(key.id)}
            actions={menuOf}
            empty={
              <Text variant="footnote" tone="secondary">
                Nenhuma chave com essa busca ou situação.
              </Text>
            }
          />
        </>
      )}

      {editing && (
        <ApiKeyDialog
          apiKey={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(key, secret) => {
            if (secret) {
              setKeys((current) => [key, ...current]);
              setReveal({ title: "Chave criada", description: key.name, secret, example: { label: "Exemplo com a chave", code: curlOf(baseUrl, secret) } });
            } else {
              replace(key);
              toast({ title: "Chave salva", description: key.name, tone: "success" });
            }
            setEditing(null);
          }}
        />
      )}

      {opened && (
        <ApiKeyDetails
          apiKey={opened}
          requests={requests.filter((request) => request.keyId === opened.id)}
          canManage={canManage}
          onClose={() => setOpenId(null)}
          onEdit={() => setEditing(opened)}
          onRotate={() => setConfirm({ kind: "rotate", key: opened })}
          onRevoke={() => setConfirm({ kind: "revoke", key: opened })}
        />
      )}

      <SecretDialog reveal={reveal} onClose={() => setReveal(null)} />

      <ConfirmDialog
        open={confirm !== null}
        pending={pending}
        tone={confirm?.kind === "rotate" ? "default" : "danger"}
        title={confirm?.kind === "rotate" ? "Renovar esta chave?" : confirm?.kind === "revoke" ? "Revogar esta chave?" : "Excluir esta chave?"}
        description={
          !confirm
            ? ""
            : confirm.kind === "rotate"
              ? `O valor atual de ${confirm.key.name} para de funcionar na hora e um novo aparece uma vez. Nome, permissões e limites ficam.`
              : confirm.kind === "revoke"
                ? `${confirm.key.name} para de abrir a API na hora e não volta mais. Ela fica na lista, com o registro de chamadas.`
                : `${confirm.key.name} sai da lista junto com o registro de chamadas dela. Se estiver em uso, para de funcionar na hora.`
        }
        confirmLabel={confirm?.kind === "rotate" ? "Renovar chave" : confirm?.kind === "revoke" ? "Revogar chave" : "Excluir chave"}
        pendingLabel={confirm?.kind === "rotate" ? "Renovando" : confirm?.kind === "revoke" ? "Revogando" : "Excluindo"}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirm()}
      />
    </SettingsPage>
  );
}

type Expiry = "keep" | "none" | "30" | "90" | "365";

const expiryOf = (choice: Expiry, current: string | null) => {
  if (choice === "keep") return current;
  if (choice === "none") return null;
  return new Date(Date.now() + Number(choice) * 86_400_000).toISOString();
};

/* As permissões por área, para a lista ler em grupos e cada uma ter o glifo do domínio que abre. */
const scopeGroups: ChoiceGroup[] = [
  { label: "Clientes", icon: UsersIcon, match: (id) => id.startsWith("clientes:") },
  { label: "Funil de vendas", icon: FunnelIcon, match: (id) => id.startsWith("crm:") },
  { label: "Orçamentos", icon: FileTextIcon, match: (id) => id.startsWith("orcamentos:") },
  { label: "Contratos", icon: SignatureIcon, match: (id) => id.startsWith("contratos:") },
  { label: "Projetos", icon: BriefcaseIcon, match: (id) => id.startsWith("projetos:") },
  { label: "Tarefas", icon: ListChecksIcon, match: (id) => id.startsWith("tarefas:") },
  { label: "Cobranças", icon: ReceiptIcon, match: (id) => id.startsWith("cobrancas:") },
  { label: "Financeiro", icon: CurrencyCircleDollarIcon, match: (id) => id.startsWith("financeiro:") },
  { label: "Webhooks", icon: WebhooksLogoIcon, match: (id) => id.startsWith("webhooks:") },
];

const scopeShortcuts: ChoiceShortcut[] = [
  { label: "Escolher todas", icon: ChecksIcon, ids: allScopes },
  { label: "Só consultar", icon: EyeIcon, ids: readScopes },
  { label: "Limpar escolha", icon: XCircleIcon, ids: [] },
];

/** Dentro do grupo a área já está dita: "Clientes: consultar" vira "Consultar". */
const scopeAction = (scope: { label: string }) => {
  const action = scope.label.split(": ")[1] ?? scope.label;
  return action.charAt(0).toLocaleUpperCase("pt-BR") + action.slice(1);
};

/**
 * Criar e editar (refeita em 2026-12-06 nos mesmos princípios do webhook, a pedido), na janela dupla de criar e
 * editar da casa: à esquerda o formulário em cinco seções numeradas (quem usa, as permissões na lista suspensa, a
 * validade e o limite, de onde pode chamar e a situação), com o cabeçalho e o rodapé fixos; à direita a prévia da
 * chave como ela vai ficar. No celular a prévia sai e salvar e cancelar sobem para a barra flutuante.
 */
function ApiKeyDialog({ apiKey, onClose, onSaved }: { apiKey: ApiKeyView | null; onClose: () => void; onSaved: (key: ApiKeyView, secret?: string) => void }) {
  const title = apiKey ? "Editar chave" : "Nova chave de API";
  return (
    <Dialog open onClose={onClose} label={title} size="xl" surface="solid" focusOnOpen={false} className={formWindow.window}>
      <ApiKeyForm apiKey={apiKey} title={title} onClose={onClose} onSaved={onSaved} />
    </Dialog>
  );
}

function ApiKeyForm({ apiKey, title, onClose, onSaved }: { apiKey: ApiKeyView | null; title: string; onClose: () => void; onSaved: (key: ApiKeyView, secret?: string) => void }) {
  const titleId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(apiKey?.name ?? "");
  const [description, setDescription] = useState(apiKey?.description ?? "");
  const [scopes, setScopes] = useState<string[]>(apiKey?.scopes ?? readScopes);
  const [expiry, setExpiry] = useState<Expiry>(apiKey ? (apiKey.expiresAt ? "keep" : "none") : "90");
  const [rateLimit, setRateLimit] = useState(String(apiKey?.rateLimit ?? DEFAULT_RATE_LIMIT));
  const [ips, setIps] = useState((apiKey?.allowedIps ?? []).join("\n"));
  const [enabled, setEnabled] = useState(apiKey?.enabled ?? true);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const expiryOptions: { value: Expiry; label: string }[] = [
    ...(apiKey?.expiresAt ? [{ value: "keep" as const, label: `Manter até ${dateOnly(apiKey.expiresAt)}` }] : []),
    { value: "none", label: "Sem prazo" },
    { value: "30", label: "30 dias a partir de hoje" },
    { value: "90", label: "90 dias a partir de hoje" },
    { value: "365", label: "1 ano a partir de hoje" },
  ];

  const ipList = ips
    .split(/\s+/)
    .map((ip) => ip.trim())
    .filter(Boolean);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const values = { name, description, scopes, enabled, expiresAt: expiryOf(expiry, apiKey?.expiresAt ?? null), rateLimit: Number(rateLimit), allowedIps: ipList };
    if (apiKey) {
      const result = await callAction(updateApiKeyAction({ ...values, id: apiKey.id }));
      setSaving(false);
      if (!result.ok) return setError({ message: result.error, field: result.field });
      onSaved(result.key);
    } else {
      const result = await callAction(createApiKeyAction(values));
      setSaving(false);
      if (!result.ok) return setError({ message: result.error, field: result.field });
      onSaved(result.key, result.secret);
    }
  };

  const action = apiKey ? "Salvar" : "Criar chave";

  useFloatingActionsRegistration({
    primary: { label: saving ? "Salvando" : action, loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: onClose },
  });

  const fieldError = (field: string) => (error && (error.field?.split(".")[0] === field || (field === "name" && !error.field)) ? error.message : undefined);
  const known = ["name", "description", "scopes", "expiresAt", "rateLimit", "allowedIps"];
  const expiryLabel = expiryOptions.find((option) => option.value === expiry)?.label ?? "Sem prazo";

  return (
    <>
      <form ref={form} className={formWindow.formCard} aria-labelledby={titleId} noValidate onSubmit={(event) => void save(event)}>
        <div className={formWindow.head}>
          <header className={formWindow.cardHead}>
            <Text as="h2" id={titleId} variant="callout" weight="semibold" truncate className={formWindow.cardTitle}>
              {title}
            </Text>
            <IconButton label="Fechar" variant="ghost" size="sm" disabled={saving} onClick={onClose}>
              <XIcon />
            </IconButton>
          </header>
        </div>

        <div className={formWindow.body}>
          <Part number={1} title="Identificação" hint="Quem usa a chave">
            <Field label="Nome" required error={fieldError("name")}>
              <Input size="sm" value={name} maxLength={60} placeholder="Ex.: planilha financeira" disabled={saving} invalid={Boolean(fieldError("name"))} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Descrição" error={fieldError("description")}>
              <Textarea value={description} rows={2} maxLength={500} placeholder="Para que serve e quem cuida dela" disabled={saving} onChange={(event) => setDescription(event.target.value)} />
            </Field>
          </Part>

          <Part number={2} title="Permissões" hint="O que a chave abre">
            <ChoicePicker
              label="A chave pode"
              menuLabel="Permissões da chave"
              options={apiScopes}
              groups={scopeGroups}
              shortcuts={scopeShortcuts}
              words={{ all: "Todas as permissões", empty: "Escolha as permissões" }}
              short={scopeAction}
              value={scopes}
              onChange={setScopes}
              disabled={saving}
              error={fieldError("scopes")}
            />
          </Part>

          <Part number={3} title="Validade e limite" hint="Por quanto tempo e quanto">
            <div className={formWindow.pair}>
              <Field label="Validade" error={fieldError("expiresAt")}>
                <Select label="Validade" size="sm" value={expiry} onChange={setExpiry} options={expiryOptions} disabled={saving} />
              </Field>
              <Field label="Chamadas por minuto" error={fieldError("rateLimit")}>
                <Input size="sm" type="number" inputMode="numeric" min={1} max={1000} value={rateLimit} disabled={saving} onChange={(event) => setRateLimit(event.target.value)} />
              </Field>
            </div>
          </Part>

          <Part number={4} title="Acesso" hint="De onde pode chamar">
            <Field label="IPs liberados" error={fieldError("allowedIps")}>
              <Textarea value={ips} rows={2} placeholder="Ex.: 203.0.113.10" spellCheck={false} disabled={saving} onChange={(event) => setIps(event.target.value)} />
            </Field>
            <Text variant="caption1" tone="secondary">
              Um por linha. Vazio libera qualquer IP.
            </Text>
          </Part>

          <Part number={5} title="Situação" hint="Desligada, recusa tudo">
            <Switch checked={enabled} disabled={saving} onChange={(event) => setEnabled(event.target.checked)}>
              Chave habilitada
            </Switch>
          </Part>

          {error && error.field && !known.includes(error.field.split(".")[0]) && (
            <Text variant="footnote" tone="danger" role="alert" className={formWindow.alert}>
              {error.message}
            </Text>
          )}
        </div>

        <footer className={formWindow.cardFoot}>
          <Button type="button" variant="ghost" size="sm" radius="md" disabled={saving} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" radius="md" iconStart={apiKey ? <CheckIcon /> : <PlusIcon />} loading={saving} disabled={!name.trim() || scopes.length === 0}>
            {saving ? "Salvando" : action}
          </Button>
        </footer>
      </form>

      {/* A prévia: a chave como ela vai ficar, tirada do rascunho */}
      <aside className={formWindow.preview} aria-label="Prévia da chave">
        <div className={formWindow.block}>
          <p className={formWindow.sheetEyebrow}>
            <Text as="span" variant="caption2" tone="secondary" weight="semibold">
              Chave de API
            </Text>
          </p>
          <div className={formWindow.sheetNaming}>
            <Text as="p" variant="headline" weight="semibold" className={formWindow.sheetName}>
              {name.trim() || "Sem nome"}
            </Text>
            {description.trim() && (
              <Text as="p" variant="footnote" tone="secondary" className={formWindow.sheetDescription}>
                {description.trim()}
              </Text>
            )}
          </div>
          <div className={formWindow.sheetBadges}>
            <DataTableStatus tone={enabled ? "success" : "neutral"}>{enabled ? "Habilitada" : "Pausada"}</DataTableStatus>
          </div>
        </div>

        <div className={formWindow.block}>
          <Text as="p" variant="footnote" weight="semibold">
            Permissões, {scopes.length} de {allScopes.length}
          </Text>
          {scopes.length === 0 ? (
            <Text variant="footnote" tone="secondary">
              Nenhuma permissão escolhida: sem elas a chave não abre rota nenhuma.
            </Text>
          ) : (
            <dl className={formWindow.rows}>
              {apiScopes
                .filter((scope) => scopes.includes(scope.id))
                .map((scope) => (
                  <div key={scope.id}>
                    <dt>{scope.label}</dt>
                    <dd>
                      <code>{scope.id}</code>
                    </dd>
                  </div>
                ))}
            </dl>
          )}
        </div>

        <div className={formWindow.block}>
          <Text as="p" variant="footnote" weight="semibold">
            Uso
          </Text>
          <dl className={formWindow.rows}>
            <div>
              <dt>Validade</dt>
              <dd>{expiryLabel}</dd>
            </div>
            <div>
              <dt>Limite</dt>
              <dd>{Number(rateLimit) > 0 ? `${rateLimit} por minuto` : "Não informado"}</dd>
            </div>
            <div>
              <dt>IPs</dt>
              <dd>{ipList.length === 0 ? "Qualquer IP" : ipList.length === 1 ? ipList[0] : `${ipList.length} liberados`}</dd>
            </div>
            <div>
              <dt>Autenticação</dt>
              <dd>Bearer spk_live_…</dd>
            </div>
          </dl>
        </div>
      </aside>
    </>
  );
}

/** Uma chamada em palavras: liberada, ou o motivo da recusa. */
const requestResult = (request: ApiRequestView) =>
  request.status === 200 ? "Liberada" : `${request.status}, ${request.code ? (accessCodeLabel[request.code] ?? request.code) : "Recusada"}`;

/**
 * O detalhe de uma chave na janela em segmentos (2026-12-06, a pedido: o desenho da prévia de orçamento do ERP), com
 * a identidade no alto do quadro (a marca, o nome, o prefixo, quando foi criada e o último uso, e a situação) e três
 * segmentos: **Informações**, em grade; **Permissões**, com as rotas que cada uma abre; e **Chamadas**, todas as dos
 * últimos trinta dias numa tabela, lidas ao abrir o segmento e com o atualizar na ponta. Editar, renovar e revogar
 * moram no pé da coluna.
 */
function ApiKeyDetails({
  apiKey,
  requests: initialRequests,
  canManage,
  onClose,
  onEdit,
  onRotate,
  onRevoke,
}: {
  apiKey: ApiKeyView;
  requests: ApiRequestView[];
  canManage: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRotate: () => void;
  onRevoke: () => void;
}) {
  const { toast } = useToast();
  const [requests, setRequests] = useState(initialRequests);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = async () => {
    setLoading(true);
    const result = await callAction(loadApiRequestsAction({ keyId: apiKey.id }));
    setLoading(false);
    if (!result.ok) {
      toast({ title: "Não deu para carregar as chamadas", description: result.error, tone: "danger" });
      return;
    }
    setRequests(result.requests);
    setLoaded(true);
  };

  const state = apiKeyStatus(apiKey);
  const allowed = requests.filter((request) => request.status === 200).length;
  const granted = apiScopes.filter((scope) => apiKey.scopes.includes(scope.id));

  const information = (
    <WindowFields
      sections={[
        {
          fields: [
            { label: "Validade", value: apiKey.expiresAt ? dateTime(apiKey.expiresAt) : "Sem prazo", span: 2 },
            { label: "Limite", value: `${apiKey.rateLimit} chamadas por minuto`, span: 2 },
            { label: "IPs liberados", value: apiKey.allowedIps.length ? apiKey.allowedIps.join(", ") : "Qualquer IP", span: 2 },
            { label: "Chamadas", value: `${requests.length} nos últimos trinta dias, ${allowed} liberadas`, span: 2 },
            ...(apiKey.rotatedAt ? [{ label: "Renovada", value: dateTime(apiKey.rotatedAt), span: 2 as const }] : []),
            ...(apiKey.revokedAt ? [{ label: "Revogada", value: dateTime(apiKey.revokedAt), span: 2 as const }] : []),
            { label: "Identificador", value: <code>{apiKey.id}</code>, span: "total" },
          ],
        },
        ...(apiKey.description ? [{ title: "Descrição", fields: [{ label: "Para que serve", value: apiKey.description, span: "total" as const }] }] : []),
      ]}
    />
  );

  const permissions = (
    <div className={styles.endpoints}>
      {granted.map((scope) => (
        <div key={scope.id} role="group" aria-label={scope.label}>
          <div className={styles.scopeHead}>
            <Text as="span" variant="footnote" weight="semibold">
              {scope.label}
            </Text>
            <code>{scope.id}</code>
          </div>
          {scope.endpoints.map((endpoint) => (
            <div key={`${endpoint.method} ${endpoint.path}`} className={styles.endpoint}>
              <span className={styles.method}>{endpoint.method}</span>
              <code>{endpoint.path}</code>
              <span>{endpoint.description}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  const calls = (
    <section className={styles.dialogSection} aria-label="Chamadas com esta chave">
      <div className={styles.sectionHead}>
        <Text as="p" variant="footnote" tone="secondary">
          {loaded ? `${requests.length} ${requests.length === 1 ? "chamada" : "chamadas"} nos últimos trinta dias, ${allowed} ${allowed === 1 ? "liberada" : "liberadas"}` : "As chamadas dos últimos trinta dias"}
        </Text>
        <Button variant="outline" size="sm" radius="md" iconStart={<ArrowClockwiseIcon />} loading={loading} onClick={() => void load()}>
          Atualizar
        </Button>
      </div>
      <DataTable
        label={`Chamadas com a chave ${apiKey.name}`}
        rows={requests}
        rowKey={(request) => String(request.id)}
        loading={loading && !loaded}
        columns={[
          { id: "at", header: "Quando", sortable: true, sortValue: (request) => request.createdAt, cell: (request) => <span className={styles.muted}>{dateTime(request.createdAt)}</span> },
          { id: "method", header: "Método", cell: (request) => <span className={styles.method}>{request.method}</span> },
          { id: "path", header: "Endereço", cell: (request) => <span className={styles.url}>{request.path}</span> },
          {
            id: "result",
            header: "Resultado",
            sortable: true,
            sortValue: (request) => request.status,
            cell: (request) => <DataTableStatus tone={request.status === 200 ? "success" : request.status === 429 ? "warning" : "danger"}>{requestResult(request)}</DataTableStatus>,
          },
          { id: "ip", header: "IP", cell: (request) => <span className={styles.muted}>{request.ip ?? "Sem IP"}</span> },
        ]}
        empty={
          <Text variant="footnote" tone="secondary">
            Nenhuma chamada com esta chave nos últimos trinta dias.
          </Text>
        }
      />
    </section>
  );

  return (
    <SegmentedWindow
      open
      onClose={onClose}
      eyebrow="Chave de API"
      title={apiKey.name}
      onSegmentChange={(id) => {
        if (id === "calls" && !loaded && !loading) void load();
      }}
      identity={
        <WindowIdentity
          media={<KeyIcon />}
          title={apiKey.name}
          pills={<WindowPill>{apiKey.prefix}…</WindowPill>}
          lines={[
            { icon: CalendarBlankIcon, label: `Criada em ${dateTime(apiKey.createdAt)}` },
            { icon: ClockIcon, label: apiKey.lastUsedAt ? `Usada ${ago(apiKey.lastUsedAt)}${apiKey.lastUsedIp ? `, de ${apiKey.lastUsedIp}` : ""}` : "Nunca usada" },
          ]}
          badges={<DataTableStatus tone={statusTone[state]}>{apiKeyStatusLabel[state]}</DataTableStatus>}
        />
      }
      segments={[
        { id: "info", label: "Informações", icon: InfoIcon, content: information },
        { id: "scopes", label: "Permissões", icon: ShieldCheckIcon, count: granted.length, content: permissions },
        { id: "calls", label: "Chamadas", icon: ClockCounterClockwiseIcon, count: loaded ? requests.length : undefined, content: calls },
      ]}
      actions={
        canManage && !apiKey.revokedAt
          ? [
              { label: "Editar", icon: PencilSimpleIcon, onClick: onEdit },
              { label: "Renovar", icon: ArrowsClockwiseIcon, onClick: onRotate },
              { label: "Revogar", icon: ProhibitIcon, onClick: onRevoke, tone: "danger" },
            ]
          : undefined
      }
    />
  );
}
