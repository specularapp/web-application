"use client";

import { CheckIcon, KeyIcon, LockSimpleIcon, PencilSimpleIcon, ShieldCheckIcon, TagIcon, TrashIcon } from "@/components/ui/icon";
import { useRef, useState, type FormEvent } from "react";
import type { FloatingActions } from "@/components/layout/floating-actions";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { SegmentedWindow, WindowForm, WindowFormAlert, WindowFormRow, WindowFormSection, WindowIdentity } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { callAction } from "@/lib/action";
import { deleteCredentialAction, saveCredentialAction } from "@/features/credentials/actions";
import { credentialKinds, type Credential, type CredentialKind } from "@/features/credentials/summary";
import { useCredentials } from "./credentials-context";
import styles from "./automation-editor.module.css";

export type CredentialFieldProps = {
  value: string;
  onChange: (id: string) => void;
  label: string;
  /** O método escolhido em Autenticação: a lista só mostra credenciais dele, e a nova nasce dele. */
  kind: CredentialKind;
};

/** O valor da opção "Criar credencial" no fim da lista, que abre a janela em vez de escolher. */
const CREATE = "__criar__";

// O campo Credencial dos passos que chamam outro sistema, no jeito do n8n (2026-12-06, a pedido: "autenticação lista
// os métodos, e depois as credenciais; quando não houver nenhuma, no próprio dropdown aparece a opção para criar, e
// não um container gigante"). A lista só tem as credenciais do método escolhido em Autenticação, e a última opção é
// "+ Criar credencial", que abre a janela no meio da tela e já liga a nova ao passo; sem nenhuma, é a única opção. O
// lápis ao lado edita a escolhida. Os segredos nunca voltam para a tela.
export function CredentialField({ value, onChange, label, kind }: CredentialFieldProps) {
  const { credentials } = useCredentials();
  const [editing, setEditing] = useState<Credential | "new" | null>(null);
  const options = credentials.filter((credential) => credential.kind === kind);
  const current = options.find((credential) => credential.id === value) ?? null;
  const stale = Boolean(value) && !current;

  return (
    <>
      <div className={styles.credentialRow}>
        <Select<string>
          label={label}
          size="sm"
          placeholder={options.length === 0 ? "Nenhuma credencial deste tipo" : "Escolha a credencial"}
          options={[...options.map((credential) => ({ value: credential.id, label: credential.name })), { value: CREATE, label: `+ Criar credencial (${credentialKinds[kind].label})` }]}
          value={current ? current.id : undefined}
          onChange={(next) => (next === CREATE ? setEditing("new") : onChange(next))}
        />
        <IconButton label="Editar a credencial" variant="outline" size="sm" radius="md" disabled={!current} onClick={() => current && setEditing(current)}>
          <PencilSimpleIcon />
        </IconButton>
      </div>
      {current && <span className={styles.credentialHint}>{current.hint}</span>}
      {stale && (
        <Text as="p" variant="caption1" tone="danger">
          A credencial escolhida não existe mais ou é de outro tipo. Escolha outra ou crie uma.
        </Text>
      )}

      {editing && (
        <CredentialDialog
          credential={editing === "new" ? null : editing}
          kind={editing === "new" ? kind : editing.kind}
          onClose={() => setEditing(null)}
          onSaved={(credential) => {
            setEditing(null);
            onChange(credential.id);
          }}
          onDeleted={(id) => {
            setEditing(null);
            if (id === value) onChange("");
          }}
        />
      )}
    </>
  );
}

type DialogProps = { credential: Credential | null; kind: CredentialKind; onClose: () => void; onSaved: (credential: Credential) => void; onDeleted: (id: string) => void };

/* A janela da credencial segue a janela em segmentos no modo formulário, a de todo "adicionar" da casa (2026-12-08, a
   pedido: "precisa usar o mesmo modelo que temos para adicionar [...] igual tem do adicionar WhatsApp"). Ela abre por
   cima da janela do passo, e a pilha de camadas da `Dialog` faz o Escape e o toque fora fecharem só a de cima. No alto,
   a identidade vestida com o rascunho; no segmento, o nome e o segredo do método do passo; apagar mora nas ações da
   coluna, longe de salvar. Na edição o segredo vem vazio e o guardado continua valendo até a pessoa digitar outro, como
   o valor mascarado do n8n. */
function CredentialDialog({ credential, kind, onClose, onSaved, onDeleted }: DialogProps) {
  const { saved, removed } = useCredentials();
  const { toast } = useToast();
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(credential?.name ?? "");
  const [token, setToken] = useState("");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [keyName, setKeyName] = useState(kind === "query" ? "api_key" : "X-API-Key");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const keeping = credential ? "Guardado. Deixe vazio para manter." : undefined;
  const title = credential ? "Editar credencial" : "Nova credencial";

  const payload = () => {
    const base = { ...(credential ? { id: credential.id } : {}), name };
    if (kind === "bearer") return { ...base, kind, token };
    if (kind === "basic") return { ...base, kind, user, password };
    if (kind === "header") return { ...base, kind, headerName: keyName, value };
    return { ...base, kind, paramName: keyName, value };
  };

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    const result = await callAction(saveCredentialAction(payload()));
    setSaving(false);
    if (!result.ok) return setError({ message: result.error, field: result.field });
    saved(result.credential);
    toast({ title: credential ? "Credencial salva" : "Credencial criada", description: `${result.credential.name} já está ligada ao passo.`, tone: "success", feedback: false });
    onSaved(result.credential);
  };

  const remove = async () => {
    if (!credential) return;
    setDeleting(true);
    const result = await callAction(deleteCredentialAction({ id: credential.id }));
    setDeleting(false);
    setConfirming(false);
    if (!result.ok) return setError({ message: result.error });
    removed(credential.id);
    onDeleted(credential.id);
  };

  /* Escape, o toque fora e o X passam por aqui: no meio do salvamento a janela não fecha, senão a credencial nasce
     sem ficar ligada ao passo. */
  const close = () => {
    if (!saving) onClose();
  };

  const floating: FloatingActions = {
    primary: { label: saving ? "Salvando" : "Salvar", loading: saving, onClick: () => form.current?.requestSubmit() },
    cancel: { label: "Cancelar", onClick: close },
  };

  const fieldError = (field: string) => (error?.field === field ? error.message : undefined);
  const keyLabel = kind === "header" ? "Cabeçalho" : "Parâmetro";

  const content = (
    <WindowForm>
      <WindowFormSection>
        <Field label="Nome" required error={fieldError("name")}>
          <Input size="sm" value={name} maxLength={60} placeholder="Ex.: API do ERP" autoComplete="off" disabled={saving} invalid={Boolean(fieldError("name"))} onChange={(event) => setName(event.target.value)} />
        </Field>
      </WindowFormSection>

      <WindowFormSection title="Segredo">
        {kind === "bearer" && (
          <Field label="Token" required={!credential} error={fieldError("token")}>
            <PasswordInput size="sm" value={token} autoComplete="off" placeholder={keeping ?? "Cole o token"} disabled={saving} onChange={(event) => setToken(event.target.value)} />
          </Field>
        )}
        {kind === "basic" && (
          <WindowFormRow>
            <Field label="Usuário" required={!credential} error={fieldError("user")}>
              <Input size="sm" value={user} autoComplete="off" placeholder={keeping ?? "usuário"} disabled={saving} onChange={(event) => setUser(event.target.value)} />
            </Field>
            <Field label="Senha">
              <PasswordInput size="sm" value={password} autoComplete="new-password" placeholder={keeping ?? "senha"} disabled={saving} onChange={(event) => setPassword(event.target.value)} />
            </Field>
          </WindowFormRow>
        )}
        {(kind === "header" || kind === "query") && (
          <WindowFormRow>
            <Field label={kind === "header" ? "Nome do cabeçalho" : "Nome do parâmetro"} required error={fieldError(kind === "header" ? "headerName" : "paramName")}>
              <Input size="sm" value={keyName} autoComplete="off" spellCheck={false} disabled={saving} onChange={(event) => setKeyName(event.target.value)} />
            </Field>
            <Field label="Valor" required={!credential} error={fieldError("value")}>
              <PasswordInput size="sm" value={value} autoComplete="off" placeholder={keeping ?? "Cole o valor"} disabled={saving} onChange={(event) => setValue(event.target.value)} />
            </Field>
          </WindowFormRow>
        )}
      </WindowFormSection>
    </WindowForm>
  );

  return (
    <>
      <SegmentedWindow
        open
        onClose={close}
        closeDisabled={saving}
        eyebrow="Credencial"
        title={title}
        formRef={form}
        floating={floating}
        onSubmit={(event) => void save(event)}
        identity={
          <WindowIdentity
            media={<KeyIcon />}
            title={name.trim() || "Nome da credencial"}
            lines={[
              { icon: ShieldCheckIcon, label: credentialKinds[kind].label },
              ...(kind === "header" || kind === "query" ? [{ icon: TagIcon, label: `${keyLabel} ${keyName.trim() || "sem nome"}` }] : []),
              { icon: LockSimpleIcon, label: credential ? `Guardado agora: ${credential.hint}` : "Guardado cifrado, não aparece de novo" },
            ]}
          />
        }
        segments={[{ id: "credential", label: "Credencial", icon: KeyIcon, content }]}
        actions={credential ? [{ label: "Apagar", icon: TrashIcon, tone: "danger", disabled: saving, onClick: () => setConfirming(true) }] : undefined}
        footer={
          <>
            {error && !error.field && <WindowFormAlert>{error.message}</WindowFormAlert>}
            <Button variant="ghost" size="sm" radius="md" disabled={saving} onClick={close}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" radius="md" iconStart={<CheckIcon />} loading={saving} disabled={!name.trim()}>
              {saving ? "Salvando" : "Salvar"}
            </Button>
          </>
        }
      />

      {credential && (
        <ConfirmDialog
          open={confirming}
          title={`Apagar ${credential.name}?`}
          description="Os passos que usam esta credencial deixam de se autenticar até você escolher outra. Não dá para desfazer."
          tone="danger"
          confirmLabel="Apagar"
          pendingLabel="Apagando"
          pending={deleting}
          onClose={() => setConfirming(false)}
          onConfirm={() => void remove()}
        />
      )}
    </>
  );
}
