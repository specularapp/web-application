"use client";

import {
  BellIcon,
  CalendarBlankIcon,
  CopyIcon,
  DotsThreeIcon,
  InfoIcon,
  KeyIcon,
  PencilSimpleIcon,
  ShieldCheckIcon,
  TrashIcon,
} from "@/components/ui/icon";
import { useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { CheckoutPanel } from "@/features/billing/components/checkout-panel";
import { WelcomeSplash } from "@/features/auth/components/welcome-splash";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Listbox, type ListboxPlacement } from "@/components/ui/listbox";
import { Pagination } from "@/components/ui/pagination";
import { SegmentedWindow, WindowFields, WindowIdentity, WindowPill } from "@/components/ui/segmented-window";
import { Select } from "@/components/ui/select";
import { Inline, Stack } from "@/components/ui/stack";
import { RichTextView } from "@/components/ui/rich-text";
import { LazyRichTextEditor } from "@/components/ui/rich-text/lazy";
import { Text } from "@/components/ui/text";
import type { DocNode } from "@/lib/rich-doc";
import { Toast } from "@/components/ui/toast";
import { memberRoleOptions } from "@/features/onboarding/labels";
import { TeamPeoplePanel } from "@/features/organizations/components/team-people";
import { SettingsSection } from "@/features/settings/components/settings-page";
import styles from "./componentes.module.css";

const orderOptions = [
  { value: "recentes", label: "Mais recentes" },
  { value: "antigos", label: "Mais antigos" },
  { value: "valor", label: "Maior valor" },
  { value: "cliente", label: "Cliente A a Z" },
];

type ListboxDemoProps = {
  placement?: ListboxPlacement;
  prefix?: string;
  disabled?: boolean;
};

export function ListboxDemo({ placement, prefix, disabled }: ListboxDemoProps) {
  const [value, setValue] = useState("recentes");
  return (
    <Listbox
      label="Ordenar por"
      prefix={prefix}
      placement={placement}
      disabled={disabled}
      options={orderOptions}
      value={value}
      onChange={setValue}
    />
  );
}

export function SelectActionsDemo() {
  const { toast } = useToast();
  const [value, setValue] = useState<string>("member");

  return (
    <Select
      label="Papel de Joaquim"
      options={memberRoleOptions}
      value={value}
      size="sm"
      onChange={setValue}
      actions={[
        {
          label: "Remover do time",
          tone: "danger",
          icon: <TrashIcon weight="bold" aria-hidden="true" />,
          onSelect: () => toast({ title: "Ação da lista", description: "Aqui entraria a remoção", tone: "info" }),
        },
      ]}
    />
  );
}

/** A janela de detalhe em segmentos, com a identidade, a grade de campos e as ações no pé da coluna. */
export function SegmentedWindowDemo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Abrir detalhe
      </Button>
      <SegmentedWindow
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="Chave de API"
        title="Planilha financeira"
        identity={
          <WindowIdentity
            media={<KeyIcon />}
            title="Planilha financeira"
            pills={<WindowPill>spk_live_7Hq2…</WindowPill>}
            lines={[{ icon: CalendarBlankIcon, label: "Criada em 06/12/2026" }]}
          />
        }
        segments={[
          {
            id: "info",
            label: "Informações",
            icon: InfoIcon,
            content: (
              <WindowFields
                sections={[
                  {
                    fields: [
                      { label: "Validade", value: "90 dias", span: 2 },
                      { label: "Limite", value: "60 por minuto", span: 2 },
                    ],
                  },
                ]}
              />
            ),
          },
          { id: "scopes", label: "Permissões", icon: ShieldCheckIcon, count: 3, content: <Text variant="footnote">Clientes, orçamentos e contratos.</Text> },
        ]}
        actions={[
          { label: "Editar", icon: PencilSimpleIcon, onClick: () => setOpen(false) },
          { label: "Excluir", icon: TrashIcon, onClick: () => setOpen(false), tone: "danger" },
        ]}
      />
    </>
  );
}

export function DialogDemo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Abrir modal
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} label="Confirmar envio do orçamento" size="sm" surface="glass">
        <div className={styles.dialogDemo}>
          <Stack gap={1}>
            <Text as="h2" variant="title3">
              Confirmar envio
            </Text>
            <Text variant="subheadline" tone="secondary">
              Orçamento ORC-2026-0147
            </Text>
          </Stack>
          <div className={styles.dialogDemoBody}>
            <Text variant="body">
              O cliente receberá por e-mail o link seguro para visualizar e aprovar a proposta.
            </Text>
          </div>
          <Inline className={styles.dialogDemoFooter} gap={2} justify="end" wrap>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={() => setOpen(false)}>
              Enviar orçamento
            </Button>
          </Inline>
        </div>
      </Dialog>
    </>
  );
}

export function DropdownMenuDemo() {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState(true);
  const notify = (title: string) => toast({ title, description: "Ação demonstrada na vitrine", tone: "neutral" });

  return (
    <DropdownMenu
      label="Opções do orçamento"
      triggerLabel="Abrir opções do orçamento"
      icon={<DotsThreeIcon weight="bold" aria-hidden="true" />}
      sections={[
        {
          id: "actions",
          label: "Ações",
          items: [
            { id: "edit", label: "Editar orçamento", icon: PencilSimpleIcon, onSelect: () => notify("Editar orçamento") },
            { id: "copy", label: "Duplicar", icon: CopyIcon, onSelect: () => notify("Orçamento duplicado") },
            {
              id: "notifications",
              kind: "toggle",
              label: "Notificações",
              icon: BellIcon,
              checked: notifications,
              onChange: setNotifications,
            },
          ],
        },
        {
          id: "danger",
          items: [
            { id: "delete", label: "Excluir", icon: TrashIcon, tone: "danger", onSelect: () => notify("Ação de exclusão") },
          ],
        },
      ]}
    />
  );
}

type PaginationDemoProps = {
  total: number;
  withPageSize?: boolean;
};

export function PaginationDemo({ total, withPageSize = true }: PaginationDemoProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);

  const changePageSize = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  return (
    <Pagination
      page={page}
      pageSize={pageSize}
      total={total}
      onPageChange={setPage}
      onPageSizeChange={withPageSize ? changePageSize : undefined}
    />
  );
}

export function ToastDemo() {
  const { toast } = useToast();

  return (
    <Inline gap={2} wrap>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          toast({
            title: "Orçamento enviado",
            description: "O cliente recebeu o link por e-mail",
            tone: "success",
            action: { label: "Ver orçamento" },
          })
        }
      >
        Sucesso
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          toast({
            title: "Cobrança vence amanhã",
            description: "Padaria Aurora, R$ 6.250,00",
            tone: "warning",
            action: { label: "Lembrar cliente" },
          })
        }
      >
        Atenção
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          toast({
            title: "Pagamento recusado",
            description: "O cartão do cliente não autorizou a cobrança",
            tone: "danger",
            action: { label: "Tentar de novo" },
          })
        }
      >
        Erro, fica até agir
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          Array.from({ length: 5 }, (_, index) =>
            toast({
              title: `Contrato ${index + 1} assinado`,
              description: "Assinatura registrada com carimbo de tempo",
              tone: index % 2 ? "info" : "neutral",
            }),
          )
        }
      >
        Cinco de uma vez
      </Button>
    </Inline>
  );
}

/* Um toast por ação: o ícone sai do título (`toastKindOf`) e a cor, do tom. */
const toastSamples: { title: string; description: string; tone?: "neutral" | "info" | "success" | "warning" | "danger" }[] = [
  { title: "Orçamento aprovado", description: "Estúdio Bravo aceitou a proposta de R$ 18.400,00", tone: "success" },
  { title: "Link copiado", description: "Cole onde quiser enviar.", tone: "success" },
  { title: "Cliente criado", description: "Marina Duarte já está na base.", tone: "success" },
  { title: "Etapas salvas", description: "O funil já usa a nova ordem.", tone: "success" },
  { title: "Cobrança enviada", description: "O cliente recebe o link por e-mail.", tone: "success" },
  { title: "Pagamento confirmado", description: "R$ 2.400,00 entrou no caixa.", tone: "success" },
  { title: "Tarefa excluída", description: "Ela saiu do quadro.", tone: "neutral" },
  { title: "Cobrança vence amanhã", description: "Faltam R$ 1.200,00 da parcela 2.", tone: "warning" },
  { title: "Não deu para enviar a mensagem", description: "O WhatsApp está desconectado.", tone: "danger" },
  { title: "Essa conversa já existe", description: "Abrimos a conversa que já estava na caixa.", tone: "info" },
];

export function ToastPreview() {
  return (
    <>
      {toastSamples.map((sample) => (
        <Toast key={sample.title} {...sample} onDismiss={() => undefined} />
      ))}
    </>
  );
}

// A etapa de pagamento com o resumo de verdade e um lugar reservado no lugar do iframe do Stripe,
// que só monta com um segredo válido. Mesma porta de prévia do MfaEnroll.
export function CheckoutPreview() {
  const [visible, setVisible] = useState(true);

  if (!visible) {
    return (
      <Button variant="secondary" onClick={() => setVisible(true)}>
        Ver a etapa de pagamento
      </Button>
    );
  }

  return (
    <CheckoutPanel
      preview
      organizationId="00000000-0000-4000-8000-000000000001"
      intent={{
        mode: "setup",
        clientSecret: "seti_preview_secret_preview",
        plan: "pro",
        cycle: "monthly",
        subscriptionId: null,
        setupIntentId: "seti_preview",
        amountCents: 0,
        trialDays: 7,
      }}
      title="Guarde um cartão para começar"
      description="Nada é cobrado agora. Guardamos o cartão para a assinatura seguir sozinha quando o teste terminar."
      backLabel="Escolher outro plano"
      onBack={() => setVisible(false)}
      onDone={() => setVisible(false)}
    />
  );
}

/**
 * O cabeçalho e o rodapé de janela no primitivo (2026-09-21): a mesma peça que as janelas da aplicação
 * passaram a usar, no lugar do `header` e do `footer` que cada uma remontava com o CSS repetido.
 */
export function DialogChromeDemo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Abrir janela com cabeçalho e rodapé
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} label="Nova cobrança" size="md" placement="end" surface="page">
        <DialogHeader
          title="Nova cobrança"
          description="O cliente recebe um link para pagar"
          onClose={() => setOpen(false)}
        />
        <div className={styles.dialogDemoBody}>
          <Text variant="body">O corpo rola por dentro, entre o cabeçalho e o rodapé, que ficam presos.</Text>
        </div>
        <DialogFooter>
          <Button size="sm" radius="md" variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button size="sm" radius="md" onClick={() => setOpen(false)}>
            Criar cobrança
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}
/**
 * As pessoas de uma equipe na vitrine (2026-09-21): o mesmo bloco que a pagina da equipe mostra e que a
 * gaveta de editar equipe abre. Fica aqui porque o lugar dele no produto esta atras do login, e esta tela e
 * onde ele se confere com o olho.
 *
 * Os dados sao de mentira e as acoes falam com o servidor de verdade: e para olhar, nao para mexer.
 */
export function TeamPeopleDemo() {
  const viewer = {
    userId: "1",
    name: "Aleph Ramos",
    email: "aleph@exemplo.com.br",
    avatarUrl: null,
    role: "owner" as const,
  };

  return (
    <Stack gap={4}>
      <TeamPeoplePanel
        organizationId="demonstracao"
        viewer={viewer}
        members={[
          viewer,
          { userId: "2", name: "Marina Alves", email: "marina@exemplo.com.br", avatarUrl: null, role: "admin" as const },
          { userId: "3", name: "Tiago Prado", email: "tiago@exemplo.com.br", avatarUrl: null, role: "member" as const },
        ]}
        invites={[{ id: "4", name: "Bruna Lima", email: "bruna@exemplo.com.br", role: "member" as const }]}
        section={SettingsSection}
      />
    </Stack>
  );
}
/**
 * O texto rico da casa na vitrine (2026-09-22): o editor puro, sem caixa, com a bolha da seleção, e a
 * leitura do mesmo documento embaixo. É aqui que ele se confere com o olho, porque o lugar dele no produto
 * (a descrição da tarefa) fica atrás do login.
 */
export function RichTextDemo() {
  const [doc, setDoc] = useState<DocNode>(() => ({
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Briefing da campanha" }] },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Selecione este trecho para ver a bolha. " },
          { type: "text", marks: [{ type: "bold" }], text: "Negrito" },
          { type: "text", text: ", " },
          { type: "text", marks: [{ type: "italic" }], text: "itálico" },
          { type: "text", text: " e código no texto: " },
          { type: "text", marks: [{ type: "code" }], text: "npm run dev" },
        ],
      },
      {
        type: "taskList",
        content: [
          { type: "taskItem", attrs: { checked: true }, content: [{ type: "paragraph", content: [{ type: "text", text: "Fechar o escopo com o cliente" }] }] },
          { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [{ type: "text", text: "Escrever a proposta" }] }] },
        ],
      },
      {
        type: "codeBlock",
        attrs: { language: "typescript" },
        content: [
          {
            type: "text",
            text: 'export const metadata = {\n  openGraph: {\n    images: [\n      {\n        url: "https://exemplo.com/capa.png",\n        width: 1200,\n        height: 630,\n      },\n    ],\n  },\n};',
          },
        ],
      },
    ],
  }));

  return (
    <Stack gap={4}>
      <LazyRichTextEditor value={doc} onChange={setDoc} label="Descrição de exemplo" placeholder="Escreva algo" />
      <Text variant="caption1" tone="tertiary">
        A mesma árvore, desenhada pela leitura estática
      </Text>
      <RichTextView doc={doc} />
    </Stack>
  );
}

/** A abertura depois do login, de novo a cada clique: a mesma peça que a área logada monta quando a pessoa acaba de entrar. */
export function WelcomeSplashDemo() {
  const [run, setRun] = useState(0);

  return (
    <>
      <Button variant="outline" size="sm" radius="md" onClick={() => setRun((value) => value + 1)}>
        Ver abertura
      </Button>
      {run > 0 && <WelcomeSplash key={run} />}
    </>
  );
}
