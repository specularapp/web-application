import {
  AddressBookIcon,
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  ArrowsClockwiseIcon,
  CalendarBlankIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  CircleHalfIcon,
  ClockIcon,
  CreditCardIcon,
  ExportIcon,
  EyeIcon,
  GaugeIcon,
  PaperclipIcon,
  PaperPlaneTiltIcon,
  PersonArmsSpreadIcon,
  PlusIcon,
  QuestionIcon,
  ReceiptIcon,
  SparkleIcon,
  SunIcon,
  TrashIcon,
  WarningIcon,
  XCircleIcon,
} from "@/components/ui/icon";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Carousel } from "@/components/ui/carousel";
import { Checkbox } from "@/components/ui/checkbox";
import { CodeInput } from "@/components/ui/code-input";
import { MfaEnroll } from "@/features/auth/components/mfa-enroll";
import { GoalsBlock } from "@/features/dashboard/components/goals-block";
import { PaceBlock } from "@/features/dashboard/components/pace-block";
import { EMPTY_TARGETS, paceOf, type Goal, type GoalTargets } from "@/features/goals/summary";
import { MfaVerify } from "@/features/auth/components/mfa-verify";
import { industryOptions, memberRoleOptions } from "@/features/onboarding/labels";
import { Container } from "@/components/ui/container";
import { DatePicker } from "@/components/ui/date-picker";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { GradientBlinds } from "@/components/ui/gradient-blinds";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { TextLink } from "@/components/ui/link";
import { PasswordInput } from "@/components/ui/password-input";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { ProgressRing } from "@/components/ui/progress-ring";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Inline, Stack } from "@/components/ui/stack";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableScroll } from "@/components/ui/table";
import { Surface } from "@/components/ui/surface";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import { Tooltip } from "@/components/ui/tooltip";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { rounded } from "@/lib/corners";
import { createMetadata } from "@/lib/metadata";
import styles from "./componentes.module.css";
import {
  CheckoutPreview,
  DialogDemo,
  DropdownMenuDemo,
  ListboxDemo,
  PaginationDemo,
  DialogChromeDemo,
  RichTextDemo,
  SegmentedWindowDemo,
  TeamPeopleDemo,
  SelectActionsDemo,
  ToastDemo,
  ToastPreview,
  WelcomeSplashDemo,
} from "./demos";

export const metadata = createMetadata({
  title: "Componentes",
  description: "Vitrine dos componentes do design system do Specular",
  path: "/componentes",
  noIndex: true,
});

type Entry = {
  name: string;
  note: string;
  wide?: boolean;
  layout?: "row" | "stack";
  example: ReactNode;
};

type Group = {
  title: string;
  entries: Entry[];
};

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.sample}>
      <Text variant="caption1" tone="tertiary" font="code">
        {label}
      </Text>
      <div className={styles.sampleRow}>{children}</div>
    </div>
  );
}

/* As metas do painel em quatro momentos de um dezembro de 31 dias, com dados de exemplo: sem meta, no começo,
   quase lá e batida. O ritmo sai da mesma conta do servidor. */
function goalSample(daysLeft: number, canEdit: boolean, targets: GoalTargets, goals: Goal[]) {
  return { month: "2026-12", daysLeft, canEdit, targets, goals, pace: paceOf(goals, daysLeft, 31) };
}

const goalSamples = [
  { label: "sem metas", summary: goalSample(22, true, EMPTY_TARGETS, []) },
  {
    label: "40%",
    summary: goalSample(22, true, { revenue: 1500000, newClients: 5, approvedQuotes: 4 }, [
      { metric: "revenue", target: 1500000, current: 820000 },
      { metric: "newClients", target: 5, current: 2 },
      { metric: "approvedQuotes", target: 4, current: 1 },
    ]),
  },
  {
    label: "90%",
    summary: goalSample(6, true, { revenue: 1500000, newClients: 5, approvedQuotes: 4 }, [
      { metric: "revenue", target: 1500000, current: 1350000 },
      { metric: "newClients", target: 5, current: 4 },
      { metric: "approvedQuotes", target: 4, current: 4 },
    ]),
  },
  {
    label: "batida",
    summary: goalSample(3, false, { revenue: 1500000, newClients: 5, approvedQuotes: 0 }, [
      { metric: "revenue", target: 1500000, current: 1720000 },
      { metric: "newClients", target: 5, current: 6 },
    ]),
  },
];

const carouselSlides = [1, 2, 3].map((index) => ({
  desktop: `/banners/login-${index}-desktop.png`,
  mobile: `/banners/login-${index}-mobile.png`,
  alt: `Banner de exemplo ${index}`,
}));

const groups: Group[] = [
  {
    title: "Ações",
    entries: [
      {
        name: "Button",
        note: "Emotion e client. Texto ao centro, borda discreta, cantos rounded e peso do ícone acompanhando o do texto. Com loading, o Spinner ocupa o lugar do ícone, o botão trava e ganha aria-busy.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="variant">
              <Button variant="primary">Primário</Button>
              <Button variant="secondary">Secundário</Button>
              <Button variant="outline">Contorno</Button>
              <Button variant="ghost">Fantasma</Button>
              <Button variant="danger">Excluir</Button>
            </Sample>
            <Sample label="size">
              <Button size="sm">Pequeno</Button>
              <Button size="md">Médio</Button>
              <Button size="lg">Grande</Button>
            </Sample>
            <Sample label="radius auto acompanha a altura">
              <Button size="sm" variant="outline">
                sm, raio 16
              </Button>
              <Button size="md" variant="outline">
                md, raio 20
              </Button>
              <Button size="lg" variant="outline">
                lg, raio 24
              </Button>
            </Sample>
            <Sample label="radius fixo">
              <Button radius="md" variant="outline">
                md
              </Button>
              <Button radius="lg" variant="outline">
                lg
              </Button>
              <Button radius="xl" variant="outline">
                xl
              </Button>
              <Button radius="full" variant="outline">
                full
              </Button>
            </Sample>
            <Sample label="iconStart e iconEnd">
              <Button iconStart={<PlusIcon />}>Criar</Button>
              <Button variant="outline" iconStart={<PlusIcon />}>
                Adicionar
              </Button>
              <Button variant="ghost" iconStart={<ExportIcon />}>
                Exportar
              </Button>
              <Button variant="secondary" iconEnd={<PaperPlaneTiltIcon />}>
                Enviar orçamento
              </Button>
            </Sample>
            <Sample label="loading troca o ícone pelo Spinner e trava o clique">
              <Button loading>Entrando</Button>
              <Button variant="secondary" loading>
                Salvando
              </Button>
              <Button variant="outline" loading iconStart={<PlusIcon />}>
                Criando
              </Button>
            </Sample>
            <Sample label="locked e plan">
              <Button variant="ghost" locked plan="Alliance">
                Convidar
              </Button>
              <Button variant="outline" locked plan="Studio" iconStart={<PlusIcon />}>
                Domínio próprio
              </Button>
              <Button variant="ghost" locked>
                Automações
              </Button>
            </Sample>
            <Sample label="disabled">
              <Button disabled>Primário</Button>
              <Button variant="outline" disabled>
                Contorno
              </Button>
              <Button variant="danger" disabled>
                Excluir
              </Button>
            </Sample>
            <Sample label="background, foreground e border">
              <Button background="var(--sys-indigo)" foreground="var(--color-on-accent)">
                Cor sob medida
              </Button>
              <Button variant="outline" foreground="var(--sys-indigo)" border="var(--sys-indigo)">
                Contorno sob medida
              </Button>
            </Sample>
            <Sample label="type">
              <Button type="submit" variant="outline">
                Enviar
              </Button>
              <Button type="reset" variant="ghost">
                Limpar
              </Button>
            </Sample>
            <Sample label="fullWidth">
              <Button fullWidth>Continuar</Button>
            </Sample>
          </div>
        ),
      },
      {
        name: "IconButton",
        note: "Button quadrado com só o ícone. O label vira aria-label, então nunca fica sem nome acessível.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="variant">
              <IconButton label="Arquivar" variant="outline">
                <ArchiveIcon />
              </IconButton>
              <IconButton label="Cobrança" variant="outline">
                <CreditCardIcon />
              </IconButton>
              <IconButton label="Agenda" variant="outline">
                <CalendarBlankIcon />
              </IconButton>
              <IconButton label="Excluir" variant="danger">
                <TrashIcon />
              </IconButton>
            </Sample>
            <Sample label="size">
              <IconButton label="Ajuda" size="sm" variant="secondary">
                <QuestionIcon />
              </IconButton>
              <IconButton label="Atualizar" size="md" variant="secondary">
                <ArrowsClockwiseIcon />
              </IconButton>
              <IconButton label="Tema" size="lg" variant="secondary">
                <SunIcon />
              </IconButton>
            </Sample>
            <Sample label="radius">
              <IconButton label="Ajuda" variant="outline">
                <QuestionIcon />
              </IconButton>
              <IconButton label="Atualizar" radius="md" variant="outline">
                <ArrowsClockwiseIcon />
              </IconButton>
              <IconButton label="Tema" radius="xl" variant="outline">
                <SunIcon />
              </IconButton>
              <IconButton label="Acessibilidade" radius="full" variant="outline">
                <PersonArmsSpreadIcon />
              </IconButton>
            </Sample>
          </div>
        ),
      },
      {
        name: "Dialog",
        note: "Janela opaca e adaptativa ao tema. A chamada usa surface=glass de propósito para provar que o contrato antigo agora resolve para uma superfície sólida e legível.",
        example: <DialogDemo />,
      },
      {
        name: "SegmentedWindow",
        note: "A janela de detalhe em segmentos, no desenho da prévia de linha do ERP: a coluna com o rótulo, o título, as seções com contagem e as ações no pé; o quadro com a identidade (WindowIdentity e WindowPill), a linha pontilhada e o segmento, com os campos em grade (WindowFields). No celular a coluna sobe e vira fila.",
        example: <SegmentedWindowDemo />,
      },
      {
        name: "TeamPeoplePanel",
        note: "Quem esta na equipe, os convites pendentes e o convite novo. O mesmo bloco serve a pagina da equipe e a gaveta de editar equipe, e o que muda e so a moldura em volta.",
        example: <TeamPeopleDemo />,
      },
      {
        name: "DialogHeader e DialogFooter",
        note: "O cabeçalho e o rodapé de janela como peça do primitivo: título, linha de apoio, ações da ponta e o fechar em cima; cancelar e confirmar embaixo, escondidos no celular porque lá as ações moram na barra flutuante.",
        example: <DialogChromeDemo />,
      },
      {
        name: "RichText",
        note: "O texto rico da casa: editor sem caixa nenhuma, com a bolha da seleção numa fila só, listas de marcar, e o bloco de código com realce e o copiar na quina.",
        example: <RichTextDemo />,
      },
      {
        name: "DropdownMenu",
        note: "Menu de opções com seções, ação destrutiva e interruptor. A caixa usa a mesma superfície opaca no claro e no escuro, sem deixar o conteúdo de trás atravessar.",
        example: <DropdownMenuDemo />,
      },
    ],
  },
  {
    title: "Tipografia e estrutura",
    entries: [
      {
        name: "Text",
        note: "Escala da Apple com tracking por faixa de tamanho: -0.06em nos títulos, -0.04em no corpo e -0.02em nos textos pequenos.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="variant">
              <Stack gap={2}>
                <Text as="p" variant="largeTitle">
                  Large title
                </Text>
                <Text as="p" variant="title1">
                  Title 1
                </Text>
                <Text as="p" variant="title2">
                  Title 2
                </Text>
                <Text as="p" variant="title3">
                  Title 3
                </Text>
                <Text as="p" variant="headline">
                  Headline
                </Text>
                <Text variant="body">Body</Text>
                <Text variant="callout">Callout</Text>
                <Text variant="subheadline">Subheadline</Text>
                <Text variant="footnote">Footnote</Text>
                <Text variant="caption1">Caption 1</Text>
                <Text variant="caption2">Caption 2</Text>
              </Stack>
            </Sample>
            <Sample label="tone">
              <Stack gap={2}>
                <Text>Padrão</Text>
                <Text tone="secondary">Secundário</Text>
                <Text tone="tertiary">Terciário</Text>
                <Text tone="accent">Acento</Text>
                <Text tone="success">Sucesso</Text>
                <Text tone="warning">Atenção</Text>
                <Text tone="danger">Erro</Text>
              </Stack>
            </Sample>
            <Sample label="font e weight">
              <Stack gap={2}>
                <Text as="p" font="display" variant="title3">
                  Playfair editorial
                </Text>
                <Text font="code">Geist Mono, só para código</Text>
                <Text weight="semibold">Inter semibold</Text>
              </Stack>
            </Sample>
            <Sample label="numeric mantém a Inter com algarismo tabular">
              <Stack gap={2}>
                <Text numeric>R$ 12.480,00</Text>
                <Text numeric>R$ 111.999,00</Text>
                <Text>R$ 12.480,00 sem numeric</Text>
              </Stack>
            </Sample>
          </div>
        ),
      },
      {
        name: "Stack e Inline",
        note: "Flex em coluna e em linha, com gap na escala de espaçamento e alinhamento por prop.",
        layout: "stack",
        example: (
          <Stack gap={4}>
            <Stack gap={2}>
              <Text variant="caption1" tone="tertiary" font="code">
                Stack gap={3}
              </Text>
              <Stack gap={3}>
                <Skeleton shape="rect" height="1.25rem" />
                <Skeleton shape="rect" height="1.25rem" />
              </Stack>
            </Stack>
            <Stack gap={2}>
              <Text variant="caption1" tone="tertiary" font="code">
                Inline gap={3} justify=&quot;between&quot;
              </Text>
              <Inline gap={3} justify="between">
                <Kbd>Início</Kbd>
                <Kbd>Meio</Kbd>
                <Kbd>Fim</Kbd>
              </Inline>
            </Stack>
          </Stack>
        ),
      },
      {
        name: "Surface",
        note: "Container aninhável. A profundidade sozinha define raio e padding: 40/16, depois 24/12, 12/8 e 4/8. Cada raio interno é o externo menos o padding, e sempre cai num token.",
        wide: true,
        layout: "stack",
        example: (
          <Surface>
            <Stack gap={3}>
              <Text variant="footnote" tone="secondary">
                nível 1, raio 40 e padding 16
              </Text>
              <Surface tone="sunken">
                <Stack gap={3}>
                  <Text variant="footnote" tone="secondary">
                    nível 2, raio 24 e padding 12
                  </Text>
                  <Surface tone="raised">
                    <Stack gap={3}>
                      <Text variant="footnote" tone="secondary">
                        nível 3, raio 12 e padding 8
                      </Text>
                      <Surface tone="sunken">
                        <Text variant="caption1" tone="tertiary">
                          nível 4, raio 4
                        </Text>
                      </Surface>
                    </Stack>
                  </Surface>
                </Stack>
              </Surface>
            </Stack>
          </Surface>
        ),
      },
      {
        name: "Container",
        note: "Largura máxima do conteúdo e respiro lateral responsivo. Envolve esta página.",
        example: (
          <Text variant="footnote" tone="secondary">
            size: default, narrow, full
          </Text>
        ),
      },
      {
        name: "PageHeader",
        note: "Cabeçalho de página: avatar ou ícone, título e linha de apoio à esquerda, com 2px entre as duas linhas, e as ações à direita. Em tela estreita as ações descem para a linha de baixo. Server Component com CSS Module.",
        wide: true,
        layout: "stack",
        example: (
          <Stack gap={6}>
            <PageHeader
              as="h2"
              leading={<Avatar name="Aleph Ramos" seed="aleph@specular.app" size="md" />}
              title="Aleph Ramos"
              description="Vamos com tudo hoje!"
              actions={
                <>
                  <Button size="sm" variant="outline" iconStart={<ExportIcon />}>
                    Exportar
                  </Button>
                  <Button size="sm" iconStart={<PlusIcon />}>
                    Criar orçamento
                  </Button>
                </>
              }
            />
            <PageHeader
              as="h2"
              title="Clientes"
              description="48 clientes ativos neste trimestre"
              actions={
                <Button size="sm" iconStart={<PlusIcon />}>
                  Novo
                </Button>
              }
            />
          </Stack>
        ),
      },
      {
        name: "Card",
        note: "Cartão de bloco do painel, sem fundo: quem desenha a caixa é o fio fino do menu, e o cabeçalho (ícone, título e uma ação discreta em contorno) se separa do corpo por outro fio. Raio 24 com recuo 16, então o que for aninhado cai no raio 8. O cabeçalho tem a altura do botão pequeno mesmo sem ação, para os títulos de vizinhos ficarem na mesma linha.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Card
              heading="h3"
              title="Financeiro"
              icon={<CreditCardIcon />}
              action={
                <Button size="sm" variant="outline" radius="md">
                  Ver tudo
                </Button>
              }
            >
              <Text variant="footnote" tone="secondary">
                O corpo cresce até o fim do cartão, então dois vizinhos terminam juntos embaixo.
              </Text>
            </Card>
            <Card heading="h3" title="Sua equipe">
              <Text variant="footnote" tone="secondary">
                Sem ícone nem ação, o título continua na mesma linha do vizinho.
              </Text>
            </Card>
          </div>
        ),
      },
      {
        name: "Separator",
        note: "Divisor horizontal ou vertical, decorativo por padrão.",
        layout: "stack",
        example: (
          <Stack gap={4}>
            <Separator />
            <div className={styles.sampleRow}>
              <Text variant="footnote">Antes</Text>
              <Separator orientation="vertical" />
              <Text variant="footnote">Depois</Text>
            </div>
          </Stack>
        ),
      },
      {
        name: "VisuallyHidden",
        note: "Texto só para leitor de tela, sem ocupar espaço na tela.",
        example: (
          <Text variant="footnote" tone="secondary">
            <VisuallyHidden>Rótulo lido apenas por leitores de tela</VisuallyHidden>
            Há um texto oculto neste parágrafo
          </Text>
        ),
      },
    ],
  },
  {
    title: "Formulário",
    entries: [
      {
        name: "Label",
        note: "Rótulo de campo, com marcação de obrigatório.",
        layout: "stack",
        example: (
          <Stack gap={4}>
            <Stack gap={2}>
              <Label htmlFor="exemplo-nome">Nome do cliente</Label>
              <input id="exemplo-nome" type="text" name="nome" />
            </Stack>
            <Stack gap={2}>
              <Label htmlFor="exemplo-empresa" required>
                Empresa
              </Label>
              <input id="exemplo-empresa" type="text" name="empresa" required />
            </Stack>
          </Stack>
        ),
      },
      {
        name: "Checkbox",
        note: "Caixa nativa por baixo, invisível sobre o quadrado desenhado. Marcado e indeterminado em --color-brand com o traço na cor do fundo, como o botão primário. Canto tradicional no raio sm.",
        layout: "stack",
        example: (
          <Stack gap={3}>
            <Checkbox name="copia">Enviar cópia para o cliente</Checkbox>
            <Checkbox name="termos" defaultChecked>
              Aceitar os termos de uso
            </Checkbox>
            <Checkbox name="todos" indeterminate>
              Selecionar todos os orçamentos
            </Checkbox>
            <Checkbox name="bloqueada" disabled>
              Desabilitada
            </Checkbox>
            <Checkbox name="bloqueada-marcada" disabled defaultChecked>
              Marcada e desabilitada
            </Checkbox>
            <Inline gap={3}>
              <Checkbox aria-label="Selecionar linha" />
              <Checkbox aria-label="Selecionar linha" defaultChecked />
              <Checkbox aria-label="Selecionar todas" indeterminate />
            </Inline>
          </Stack>
        ),
      },
      {
        name: "Switch",
        note: "Interruptor com input nativo por baixo, em role switch. Trilho em pílula, polegar largo que desliza, verde do sistema quando ligado. Estado todo por :has(), sem JS.",
        layout: "stack",
        example: (
          <Stack gap={3}>
            <Switch name="notificacoes" defaultChecked>
              Receber notificações por e-mail
            </Switch>
            <Switch name="lembretes">Lembretes automáticos de cobrança</Switch>
            <Switch name="bloqueado" disabled>
              Desabilitado
            </Switch>
            <Switch name="bloqueado-ligado" disabled defaultChecked>
              Ligado e desabilitado
            </Switch>
            <Inline gap={3}>
              <Switch aria-label="Ativar" size="sm" defaultChecked />
              <Switch aria-label="Ativar" size="sm" />
              <Switch aria-label="Ativar" size="md" defaultChecked />
              <Switch aria-label="Ativar" size="md" />
            </Inline>
          </Stack>
        ),
      },
      {
        name: "Input",
        note: "Máscaras de CPF, CNPJ, telefone, CEP, dinheiro e percentual pela prop mask. R$ e % ficam fora do valor, em semibold, e o campo guarda só o número. Sem anel de foco, sem marcação de preenchimento automático e fonte com piso de 16px contra o zoom do iOS.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="size">
              <Stack gap={3} style={{ width: "100%" }}>
                <Input size="sm" placeholder="Pequeno" />
                <Input size="md" placeholder="Médio" />
                <Input size="lg" placeholder="Grande" />
              </Stack>
            </Sample>
            <Sample label="estado">
              <Stack gap={3} style={{ width: "100%" }}>
                <Input defaultValue="Com dado preenchido" />
                <Input invalid defaultValue="Valor recusado" />
                <Input disabled placeholder="Desabilitado" />
              </Stack>
            </Sample>
            <Sample label="mask de documento e contato">
              <Stack gap={3} style={{ width: "100%" }}>
                <Input mask="cpf" placeholder="000.000.000-00" />
                <Input mask="cnpj" placeholder="00.000.000/0000-00" />
                <Input mask="document" placeholder="CPF ou CNPJ, troca sozinho" />
                <Input mask="phone" placeholder="(00) 00000-0000" />
                <Input mask="cep" placeholder="00000-000" />
              </Stack>
            </Sample>
            <Sample label="mask de número">
              <Stack gap={3} style={{ width: "100%" }}>
                <Input mask="currency" placeholder="0,00" />
                <Input mask="percent" placeholder="0,00" />
                <Input mask="integer" placeholder="0" />
              </Stack>
            </Sample>
          </div>
        ),
      },
      {
        name: "DatePicker",
        note: "Data por seleção, não por digitação. Calendário em pt-BR com mês e ano em listas próprias, no lugar do select nativo. Abre em portal para nunca ficar atrás de outro campo e entrega o valor ISO num campo oculto para o formulário.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="size">
              <Stack gap={3} style={{ width: "100%" }}>
                <DatePicker size="sm" />
                <DatePicker size="md" />
                <DatePicker size="lg" />
              </Stack>
            </Sample>
            <Sample label="estado">
              <Stack gap={3} style={{ width: "100%" }}>
                <DatePicker defaultValue={new Date(2026, 8, 15)} />
                <DatePicker invalid />
                <DatePicker disabled />
              </Stack>
            </Sample>
          </div>
        ),
      },
      {
        name: "PasswordInput",
        note: "Input de senha com o botão de mostrar e ocultar na ponta. Convive com o ícone de erro do Field, que entra antes do olho.",
        layout: "stack",
        example: (
          <Stack gap={3}>
            <PasswordInput placeholder="Digite sua senha" />
            <PasswordInput defaultValue="senha-secreta" />
            <Field label="Senha" error="A senha precisa de 8 caracteres" revealError>
              <PasswordInput defaultValue="123" />
            </Field>
          </Stack>
        ),
      },
      {
        name: "Field",
        note: "Rótulo em cima, campo embaixo, tudo alinhado à esquerda. O erro só aparece depois que o campo é preenchido e perde o foco: ícone na ponta do campo com a bolha fixa acima, seta no centro do ícone.",
        layout: "stack",
        example: (
          <Stack gap={5}>
            <Field label="E-mail" required>
              <Input type="email" name="email" placeholder="cliente@empresa.com.br" autoComplete="email" />
            </Field>
            <Field label="CNPJ" error="Informe um CNPJ válido">
              <Input mask="cnpj" name="cnpj" placeholder="00.000.000/0000-00" />
            </Field>
            <Field label="Telefone" error="Informe um telefone com DDD" revealError>
              <Input mask="phone" name="telefone" placeholder="(00) 00000-0000" />
            </Field>
            <Field label="Vencimento" required>
              <DatePicker name="vencimento" />
            </Field>
          </Stack>
        ),
      },
      {
        name: "CodeInput",
        note: "Código de verificação em caixas, 3 e 3 com traço no meio. Digitar avança, apagar volta, colar distribui os 6 dígitos, setas navegam. one-time-code no primeiro dígito para o teclado sugerir o SMS ou autenticador. Com fullWidth as caixas crescem para preencher a linha.",
        layout: "stack",
        example: (
          <Stack gap={4}>
            <CodeInput label="Código de exemplo" />
            <CodeInput label="Código com erro" invalid />
            <CodeInput label="Código desabilitado" disabled />
            <CodeInput label="Código em largura cheia" fullWidth />
          </Stack>
        ),
      },
      {
        name: "Listbox",
        note: "Lista de opções de verdade, no lugar do select nativo: setas, Home, End, Enter e Escape, com a opção atual marcada e rolada para a vista ao abrir. Saiu do calendário no segundo uso e é a base do Select.",
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="placement below">
              <ListboxDemo />
            </Sample>
            <Sample label="prefix e placement above">
              <ListboxDemo prefix="Ordenar" placement="above" />
            </Sample>
            <Sample label="disabled">
              <ListboxDemo disabled />
            </Sample>
          </div>
        ),
      },
      {
        name: "Select",
        note: "O Listbox vestido de campo: mesma altura, mesmo recuo e mesmo raio do Input, com piso de 16px na fonte para o iOS não dar zoom. Guarda a escolha num input escondido, então funciona dentro de form, e aceita placeholder enquanto ninguém escolheu. Com actions, a lista ganha um divisor e itens que executam em vez de escolher, como remover.",
        layout: "stack",
        example: (
          <Stack gap={5}>
            <Field label="Área de atuação">
              <Select label="Área de atuação" options={industryOptions} placeholder="Escolha a área do time" />
            </Field>
            <Field label="Papel no time">
              <Select label="Papel no time" options={memberRoleOptions} defaultValue="member" />
            </Field>
            <div className={styles.samples}>
              <Sample label="size sm">
                <Select label="Papel" options={memberRoleOptions} defaultValue="admin" size="sm" />
              </Sample>
              <Sample label="disabled">
                <Select label="Papel" options={memberRoleOptions} defaultValue="owner" size="sm" disabled />
              </Sample>
            </div>
            <Sample label="actions, separadas por divisor no fim da lista">
              <SelectActionsDemo />
            </Sample>
          </Stack>
        ),
      },
    ],
  },
  {
    title: "Feedback",
    entries: [
      {
        name: "EmptyState",
        note: "O vazio de uma tela: o glifo do que falta, o que não existe, por que não existe e o caminho de saída. O tamanho sm serve janela, gaveta e coluna. Sem as ações ele só dá a notícia, que é o que a casa fazia antes dele.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="nada cadastrado, o convite a criar o primeiro">
              <EmptyState
                icon={AddressBookIcon}
                title="Nenhum cliente ainda"
                description="Cadastre o primeiro cliente e o histórico de orçamentos, contratos e cobranças dele passa a viver aqui."
              >
                <Button size="sm" radius="md" iconStart={<PlusIcon />}>
                  Novo cliente
                </Button>
              </EmptyState>
            </Sample>
            <Sample label="a busca não achou, com o caminho de volta">
              <EmptyState
                icon={ReceiptIcon}
                title="Nenhum orçamento encontrado"
                description="Nada bateu com o que você procurou. Tente outro número, título ou cliente, ou limpe a busca."
              >
                <Button variant="secondary" size="sm" radius="md" iconStart={<ArrowCounterClockwiseIcon />}>
                  Limpar busca
                </Button>
                <Button size="sm" radius="md" iconStart={<PlusIcon />}>
                  Novo orçamento
                </Button>
              </EmptyState>
            </Sample>
            <Sample label="size sm, para dentro de janela ou coluna">
              <EmptyState size="sm" icon={PaperclipIcon} title="Nenhum anexo" description="Arraste um arquivo para cá ou use o clipe." />
            </Sample>
          </div>
        ),
      },
      {
        name: "Progress",
        note: "Sempre tracejada, com canto suave no traço. size controla a altura e segments a densidade, que é o que define a largura de cada traço.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="size, variação de altura">
              <Stack gap={3} style={{ width: "100%" }}>
                <Progress value={89} size="xs" tone="success" />
                <Progress value={89} size="sm" tone="success" />
                <Progress value={89} size="md" tone="success" />
                <Progress value={89} size="lg" tone="success" />
                <Progress value={89} size="xl" tone="success" />
              </Stack>
            </Sample>
            <Sample label="segments, variação de largura">
              <Stack gap={3} style={{ width: "100%" }}>
                <Progress value={67} segments={64} />
                <Progress value={67} segments={32} />
                <Progress value={67} segments={16} />
                <Progress value={67} segments={4} />
              </Stack>
            </Sample>
            <Sample label="tone">
              <Stack gap={3} style={{ width: "100%" }}>
                <Progress value={40} tone="accent" />
                <Progress value={40} tone="success" />
                <Progress value={40} tone="warning" />
                <Progress value={40} tone="danger" />
              </Stack>
            </Sample>
            <Sample label="indeterminada">
              <Stack gap={3} style={{ width: "100%" }}>
                <Progress />
                <Progress size="lg" tone="warning" segments={16} />
              </Stack>
            </Sample>
          </div>
        ),
      },
      {
        name: "ProgressRing",
        note: "Anel de progresso em duas formas: o círculo inteiro e a meia rosquinha (gauge), mais grossa, de pontas retas e com o número assentado na base. O arco tem comprimento normalizado em 100, então o traço é a própria porcentagem, e cresce do zero na entrada. Cor por hue, um token de cor; size fill preenche a largura de quem o contém.",
        layout: "stack",
        example: (
          <Inline gap={5} wrap>
            <ProgressRing value={25} label="25% concluído" size="sm" />
            <ProgressRing value={62} label="62% até o nível 5" hue="var(--sys-purple)">
              <Text as="span" variant="headline" weight="semibold">
                62%
              </Text>
            </ProgressRing>
            <ProgressRing value={88} label="88% da meta" size="lg" hue="var(--color-success)">
              <Text as="span" variant="title3" weight="semibold">
                88%
              </Text>
            </ProgressRing>
            <ProgressRing variant="gauge" value={62} label="62% até o nível 5" size="lg" hue="var(--sys-purple)">
              <Text as="span" variant="title3" weight="semibold">
                62%
              </Text>
            </ProgressRing>
          </Inline>
        ),
      },
      {
        name: "Toast",
        note: "Sempre com ícone, título, descrição e um botão de ação. Raio xl com padding 12, então o botão cai no raio md concêntrico. Entra com mola por transform e opacidade, pausa no hover e no foco, fecha com Escape. Erro fica até a ação. Máximo de três na tela, o resto espera na fila.",
        wide: true,
        layout: "stack",
        example: (
          <Stack gap={4}>
            <Stack gap={2}>
              <ToastPreview />
            </Stack>
            <ToastDemo />
          </Stack>
        ),
      },
      {
        name: "Spinner",
        note: "Dois arcos opostos girando em rotação contínua. Portado do dual arc do loading-ui para CSS Module com tokens.",
        example: (
          <>
            <Spinner size="sm" />
            <Spinner />
            <Spinner size="lg" />
          </>
        ),
      },
      {
        name: "Skeleton",
        note: "Espaço reservado enquanto o conteúdo carrega.",
        layout: "stack",
        example: (
          <Stack gap={3}>
            <Inline gap={3}>
              <Skeleton shape="circle" />
              <Stack gap={2} style={{ flex: 1 }}>
                <Skeleton width="60%" />
                <Skeleton width="85%" />
              </Stack>
            </Inline>
            <Inline gap={3}>
              <Skeleton shape="circle" height="1.5rem" />
              <Skeleton shape="circle" height="2rem" />
              <Skeleton shape="circle" height="3rem" />
            </Inline>
            <Skeleton shape="rect" height="3rem" />
          </Stack>
        ),
      },
    ],
  },
  {
    title: "Dados",
    entries: [
      {
        name: "Avatar",
        note: "Sem foto entra o rosto do DiceBear no estilo Lorelei, desenhado a partir do seed (o e-mail, para o avatar não mudar quando o nome muda), sobre um pastel da paleta do sistema escolhido pela mesma semente; com src a foto vem por next/image. Círculo por padrão, rounded com raio em metade do lado, na escala do botão de ícone, e hexágono por recorte para emblema de nível. No grupo os avatares se sobrepõem em sequência, com anel na cor do fundo.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="size">
              <Avatar name="Aleph Ramos" size="xs" />
              <Avatar name="Aleph Ramos" size="sm" />
              <Avatar name="Aleph Ramos" size="md" />
              <Avatar name="Aleph Ramos" size="lg" />
            </Sample>
            <Sample label="shape">
              <Avatar name="Marina Costa" shape="circle" />
              <Avatar name="Marina Costa" shape="rounded" />
              <Avatar name="Marina Costa" shape="rounded" size="lg" />
              <Avatar name="Marina Costa" shape="hexagon" />
              <Avatar name="Marina Costa" shape="hexagon" size="lg" />
            </Sample>
            <Sample label="AvatarGroup com 2">
              <AvatarGroup>
                <Avatar name="Aleph Ramos" />
                <Avatar name="Marina Costa" />
              </AvatarGroup>
            </Sample>
            <Sample label="AvatarGroup com 3">
              <AvatarGroup>
                <Avatar name="Aleph Ramos" />
                <Avatar name="Marina Costa" />
                <Avatar name="João Pedro" />
              </AvatarGroup>
            </Sample>
            <Sample label="grupo pequeno e rounded">
              <AvatarGroup>
                <Avatar name="Aleph Ramos" size="sm" />
                <Avatar name="Marina Costa" size="sm" />
                <Avatar name="João Pedro" size="sm" />
              </AvatarGroup>
              <AvatarGroup>
                <Avatar name="Aleph Ramos" shape="rounded" />
                <Avatar name="Marina Costa" shape="rounded" />
              </AvatarGroup>
            </Sample>
          </div>
        ),
      },
      {
        name: "Badge",
        note: "Etiqueta de situação, categoria ou contagem. Um só matiz por tom gera tinta, fundo e borda com contraste AA nos dois temas. Canto rounded por tamanho, ou pílula.",
        wide: true,
        layout: "stack",
        example: (
          <div className={styles.samples}>
            <Sample label="tone, papéis do produto">
              <Badge tone="neutral">Rascunho</Badge>
              <Badge tone="brand">Studio</Badge>
              <Badge tone="accent">Enviado</Badge>
              <Badge tone="success">Aprovado</Badge>
              <Badge tone="warning">Pendente</Badge>
              <Badge tone="danger">Recusado</Badge>
              <Badge tone="info">Em revisão</Badge>
            </Sample>
            <Sample label="tone, paleta para categorias">
              <Badge tone="red">Vermelho</Badge>
              <Badge tone="orange">Laranja</Badge>
              <Badge tone="yellow">Amarelo</Badge>
              <Badge tone="green">Verde</Badge>
              <Badge tone="mint">Menta</Badge>
              <Badge tone="teal">Petróleo</Badge>
              <Badge tone="cyan">Ciano</Badge>
              <Badge tone="blue">Azul</Badge>
              <Badge tone="indigo">Índigo</Badge>
              <Badge tone="purple">Roxo</Badge>
              <Badge tone="pink">Rosa</Badge>
              <Badge tone="brown">Marrom</Badge>
            </Sample>
            <Sample label="variant">
              <Badge tone="success" variant="soft">
                Suave
              </Badge>
              <Badge tone="success" variant="solid">
                Sólida
              </Badge>
              <Badge tone="success" variant="outline">
                Contorno
              </Badge>
              <Badge variant="solid">Sólida neutra</Badge>
              <Badge variant="outline">Contorno neutro</Badge>
            </Sample>
            <Sample label="size, raio 8 em sm e md, 12 em lg">
              <Badge tone="accent" size="sm">
                Pequena
              </Badge>
              <Badge tone="accent" size="md">
                Média
              </Badge>
              <Badge tone="accent" size="lg">
                Grande
              </Badge>
            </Sample>
            <Sample label="shape">
              <Badge tone="purple" shape="rounded">
                Arredondada
              </Badge>
              <Badge tone="purple" shape="pill">
                Pílula
              </Badge>
              <Badge tone="purple" shape="pill" variant="outline">
                Pílula contorno
              </Badge>
            </Sample>
            <Sample label="icon, fluxo de situação">
              <Badge tone="neutral" icon={<CircleDashedIcon />}>
                Rascunho
              </Badge>
              <Badge tone="warning" icon={<CircleHalfIcon />}>
                Em andamento
              </Badge>
              <Badge tone="accent" icon={<EyeIcon />}>
                Em revisão
              </Badge>
              <Badge tone="success" icon={<CheckCircleIcon />}>
                Concluído
              </Badge>
            </Sample>
            <Sample label="icon, resultado de cobrança">
              <Badge tone="warning" icon={<WarningIcon />}>
                Pendente
              </Badge>
              <Badge tone="info" icon={<PaperPlaneTiltIcon />}>
                Enviada
              </Badge>
              <Badge tone="success" icon={<CheckCircleIcon />}>
                Paga
              </Badge>
              <Badge tone="danger" icon={<XCircleIcon />}>
                Falhou
              </Badge>
              <Badge tone="neutral" icon={<ClockIcon />}>
                Expirada
              </Badge>
            </Sample>
            <Sample label="só ícone, o label vira texto para leitor de tela">
              <Badge tone="neutral" icon={<CircleDashedIcon />} label="Rascunho" />
              <Badge tone="warning" icon={<CircleHalfIcon />} label="Em andamento" />
              <Badge tone="accent" icon={<EyeIcon />} label="Em revisão" />
              <Badge tone="success" icon={<CheckCircleIcon />} label="Concluído" />
              <Badge tone="brand" icon={<SparkleIcon />} label="Novo" size="lg" />
            </Sample>
            <Sample label="contagem em pílula">
              <Badge tone="danger" variant="solid" shape="pill" size="sm">
                3
              </Badge>
              <Badge tone="accent" variant="solid" shape="pill">
                12
              </Badge>
              <Badge tone="neutral" shape="pill">
                99+
              </Badge>
            </Sample>
            <Sample label="hue sob medida, para cor escolhida pelo usuário">
              <Badge hue="var(--sys-indigo)">Etiqueta da conta</Badge>
              <Badge hue="var(--sys-indigo)" variant="solid">
                Etiqueta da conta
              </Badge>
              <Badge hue="var(--sys-indigo)" variant="outline">
                Etiqueta da conta
              </Badge>
            </Sample>
          </div>
        ),
      },
      {
        name: "Table",
        note: "Tabela rolando dentro do próprio container, com cabeçalho fixo.",
        wide: true,
        layout: "stack",
        example: (
          <TableScroll label="Orçamentos recentes">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Cliente</TableHeaderCell>
                  <TableHeaderCell>Situação</TableHeaderCell>
                  <TableHeaderCell align="end">Valor</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                <TableRow>
                  <TableCell>Estúdio Bravo</TableCell>
                  <TableCell>
                    <Badge tone="success">Aprovado</Badge>
                  </TableCell>
                  <TableCell align="end">R$ 18.400,00</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Padaria Aurora</TableCell>
                  <TableCell>
                    <Badge tone="accent">Enviado</Badge>
                  </TableCell>
                  <TableCell align="end">R$ 6.250,00</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableScroll>
        ),
      },
      {
        name: "Pagination",
        note: "Barra em uma linha só: quantidade por página em dropup, faixa de itens e grupo com página atual, anterior e próxima. No mobile fica só o grupo. Raios na escala do botão de ícone: 22 em 44 fora e 18 em 36 dentro, então o encaixe com padding 4 é concêntrico.",
        wide: true,
        layout: "stack",
        example: (
          <Stack gap={5}>
            <Sample label="completa, 720 itens">
              <PaginationDemo total={720} />
            </Sample>
            <Sample label="sem escolha de quantidade">
              <PaginationDemo total={135} withPageSize={false} />
            </Sample>
            <Sample label="página única">
              <PaginationDemo total={8} />
            </Sample>
            <Sample label="vazia">
              <PaginationDemo total={0} />
            </Sample>
          </Stack>
        ),
      },
    ],
  },
  {
    title: "Navegação e marca",
    entries: [
      {
        name: "TextLink",
        note: "Link de texto com sublinhado no hover, sempre, ou tracejado: o tracejado é o atalho de ação discreto, sem borda nem recuo, que vira contínuo no hover.",
        example: (
          <>
            <TextLink href="/login">Ir para o login</TextLink>
            <TextLink href="/cadastro" underline="always">
              Criar conta
            </TextLink>
            <TextLink href="/componentes" tone="inherit">
              Vitrine
            </TextLink>
            <TextLink href="/portfolio" tone="inherit" underline="dashed">
              Ver portfólio
            </TextLink>
          </>
        ),
      },
      {
        name: "Tooltip",
        note: "Bolha invertida com seta, no padrão do shadcn. Entra com fade e zoom, fecha com Escape, e a seta cai sempre no centro do gatilho, seja qual for o alinhamento.",
        example: (
          <>
            <Tooltip content="Centralizado no gatilho">
              <Button variant="outline" size="sm">
                Centro
              </Button>
            </Tooltip>
            <Tooltip content="Bolha para a esquerda, seta no centro" align="end">
              <Button variant="outline" size="sm">
                Fim
              </Button>
            </Tooltip>
            <Tooltip content="Bolha para a direita, seta no centro" align="start">
              <Button variant="outline" size="sm">
                Início
              </Button>
            </Tooltip>
            <Tooltip content="Abaixo, quando houver espaço" side="bottom">
              <Button variant="outline" size="sm">
                Abaixo
              </Button>
            </Tooltip>
          </>
        ),
      },
      {
        name: "Kbd",
        note: "Tecla ou atalho de teclado.",
        example: (
          <>
            <Kbd>Ctrl</Kbd>
            <Kbd>K</Kbd>
            <Kbd>Esc</Kbd>
          </>
        ),
      },
      {
        name: "Carousel",
        note: "Banners em fusão automática, sem seta nem bolinha. Imagem desktop e mobile por direção de arte com getImageProps do next/image; pausa com a aba oculta e fica parado em prefers-reduced-motion.",
        layout: "stack",
        example: <Carousel slides={carouselSlides} label="Destaques" interval={3000} className={styles.mediaDemo} />,
      },
      {
        name: "BrandIcon",
        note: "Marca de terceiros a partir dos SVGs de public/brands. Por padrão é máscara em currentColor; com color mostra o SVG como está, para marcas coloridas como o Google. Entra em Button como qualquer ícone.",
        example: (
          <>
            <BrandIcon name="google" label="Google" color />
            <BrandIcon name="google" label="Google" />
            <BrandIcon name="github" label="GitHub" />
            <BrandIcon name="apple" label="Apple" />
            <BrandIcon name="figma" label="Figma" />
            <Button variant="outline" size="sm" iconStart={<BrandIcon name="github" />}>
              GitHub
            </Button>
          </>
        ),
      },
      {
        name: "ThemeToggle",
        note: "Seletor de tema por Listbox: Sistema, Claro ou Escuro. Grava o cookie theme e troca data-theme no html na hora. Flutua no canto inferior esquerdo só em homologação, para conferir as telas nos dois temas.",
        example: <ThemeToggle initial="system" floating={false} />,
      },
      {
        name: "GradientBlinds",
        note: "Fundo animado em WebGL (ogl): persianas com gradiente e holofote que segue o ponteiro. Cores por token, resolvidas em runtime. Para em prefers-reduced-motion e com a aba oculta; dpr limitado a 1.5. Portado do React Bits.",
        layout: "stack",
        example: (
          <div className={styles.mediaDemo}>
            <GradientBlinds colors={["var(--sys-pink)", "var(--sys-purple)", "var(--sys-indigo)"]} angle={12} />
          </div>
        ),
      },
      {
        name: "Logo",
        note: "Marca por máscara CSS, acompanha o tema.",
        example: (
          <>
            <Logo variant="icon" height={32} />
            <Logo variant="logo" height={32} />
            <Logo variant="logotipo" height={22} />
          </>
        ),
      },
    ],
  },
  {
    title: "Telas",
    entries: [
      {
        name: "Pagamento do plano (prévia)",
        note: "Etapa de pagamento da assinatura: resumo do pedido à esquerda e os campos de cartão à direita, cada um num FieldShell com rótulo e erro nossos. Os campos são os de verdade, e não um espaço reservado: elemento de cartão avulso monta sem segredo, que só é usado na confirmação. Aqui a confirmação está desligada, então digitar não leva a lugar nenhum.",
        wide: true,
        layout: "stack",
        example: <CheckoutPreview />,
      },
      {
        name: "Metas do mês (prévia)",
        note: "GoalsBlock, o bloco alto que abre o painel, com dados de exemplo: o selo começa apagado e ganha cor de baixo para cima conforme o mês avança, e batida a meta ele acende inteiro. Ajustar abre a janela das metas.",
        wide: true,
        example: (
          <div className={styles.goalsDemo}>
            {goalSamples.map(({ label, summary }) => (
              <Sample key={label} label={label}>
                <div className={styles.goalsFrame}>
                  <GoalsBlock summary={summary} />
                </div>
              </Sample>
            ))}
          </div>
        ),
      },
      {
        name: "Ritmo do mês (prévia)",
        note: "PaceBlock, o par do bloco da equipe no painel: o avanço das metas contra o pedaço do mês que já passou, com a marca de hoje na barra e quanto falta faturar por dia. Mesmos quatro momentos das metas.",
        wide: true,
        example: (
          <div className={styles.goalsDemo}>
            {goalSamples.map(({ label, summary }) => (
              <Sample key={label} label={label}>
                <Card title="Ritmo do mês" icon={<GaugeIcon />} className={styles.paceFrame}>
                  <PaceBlock summary={summary} />
                </Card>
              </Sample>
            ))}
          </div>
        ),
      },
      {
        name: "Abertura do login (prévia)",
        note: "WelcomeSplash, a abertura que cobre a área logada uma vez depois de entrar: fundo preto em qualquer tema, o S surge e o nome sai de trás dele; o nome volta para dentro do S, o S desliza ao meio sem mudar de tamanho e o preto fecha num círculo até o centro, revelando o painel.",
        example: <WelcomeSplashDemo />,
      },
      {
        name: "MFA cadastro (prévia)",
        note: "MfaEnroll com dados falsos para ver o layout sem sessão: QR de modelo, chave estática e verificação que falha de propósito ao completar. A tela real vive em /mfa, atrás do login.",
        wide: true,
        layout: "stack",
        example: (
          <MfaEnroll
            next="/dashboard"
            preview={{ qrCode: "/brands/qr-model.svg", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" }}
          />
        ),
      },
      {
        name: "MFA verificação (prévia)",
        note: "MfaVerify de step-up com factorId falso: preencher os 6 dígitos dispara a verificação automática e mostra o erro. Sair da conta redireciona para o login de verdade.",
        wide: true,
        layout: "stack",
        example: <MfaVerify next="/dashboard" factorId="00000000-0000-4000-8000-000000000000" />,
      },
    ],
  },
];

const pending = [
  {
    area: "ui",
    names: [
      "Radio",
      "Tabs",
      "Textarea",
    ],
  },
  {
    area: "layout",
    names: [
      "AiPanel",
      "AppShell",
      "CommandPalette",
      "Sidebar",
      "Topbar",
    ],
  },
];

const readyCount = groups.reduce((total, group) => total + group.entries.length, 0);
const pendingCount = pending.reduce((total, area) => total + area.names.length, 0);

export default function ComponentesPage() {
  return (
    <main className={styles.page}>
      <Container>
        <header className={styles.header}>
          <Logo variant="logotipo" height={22} />
          <Text as="h1" variant="largeTitle">
            Componentes
          </Text>
          <Text tone="secondary">
            Vitrine para construir e organizar o design system. Cada caixote traz o nome, uma nota curta e um exemplo
            vivo. Confira sempre nos dois temas antes de dar um componente como pronto.
          </Text>
        </header>

        <div className={styles.stats}>
          <div className={styles.stat} {...rounded("lg")}>
            <Text as="p" variant="title2" numeric>
              {readyCount}
            </Text>
            <Text variant="footnote" tone="secondary">
              prontos
            </Text>
          </div>
          <div className={styles.stat} {...rounded("lg")}>
            <Text as="p" variant="title2" numeric>
              {pendingCount}
            </Text>
            <Text variant="footnote" tone="secondary">
              pendentes
            </Text>
          </div>
          <div className={styles.stat} {...rounded("lg")}>
            <Text as="p" variant="title2" numeric>
              {groups.length}
            </Text>
            <Text variant="footnote" tone="secondary">
              grupos
            </Text>
          </div>
        </div>

        <div className={styles.groups}>
          {groups.map((group) => (
            <section key={group.title} className={styles.group}>
              <div className={styles.groupHead}>
                <Text as="h2" variant="title3">
                  {group.title}
                </Text>
                <Text variant="footnote" tone="tertiary" numeric>
                  {group.entries.length}
                </Text>
              </div>

              <div className={styles.grid}>
                {group.entries.map((entry) => (
                  <article
                    key={entry.name}
                    className={styles.box}
                    data-wide={entry.wide || undefined}
                    {...rounded("2xl")}
                  >
                    <div className={styles.boxHead}>
                      <Text as="h3" variant="headline">
                        {entry.name}
                      </Text>
                      <span className={styles.chip} data-state="ready">
                        pronto
                      </span>
                    </div>
                    <Text variant="footnote" tone="secondary">
                      {entry.note}
                    </Text>
                    <div
                      className={styles.demo}
                      data-layout={entry.layout ?? "row"}
                      {...rounded("md")}
                    >
                      {entry.example}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}

          <section className={styles.group}>
            <div className={styles.groupHead}>
              <Text as="h2" variant="title3">
                Ainda não implementados
              </Text>
              <Text variant="footnote" tone="tertiary" numeric>
                {pendingCount}
              </Text>
            </div>

            {pending.map((area) => (
              <div key={area.area} className={styles.pendingGroup}>
                <Text as="h3" variant="subheadline" weight="semibold" font="code">
                  {area.area}
                </Text>
                <div className={styles.pendingGrid}>
                  {area.names.map((name) => (
                    <div
                      key={name}
                      className={styles.pendingItem}
                      {...rounded("md")}
                    >
                      <span>{name}</span>
                      <span className={styles.chip} data-state="pending">
                        stub
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        </div>
      </Container>
    </main>
  );
}
