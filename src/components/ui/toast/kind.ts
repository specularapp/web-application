import {
  ArchiveIcon,
  ArrowCounterClockwiseIcon,
  ArrowSquareOutIcon,
  ArrowsLeftRightIcon,
  ArrowsClockwiseIcon,
  ClockIcon,
  CopyIcon,
  CopySimpleIcon,
  CurrencyCircleDollarIcon,
  DownloadSimpleIcon,
  FloppyDiskIcon,
  KeyIcon,
  PaperPlaneTiltIcon,
  PauseIcon,
  PlayIcon,
  PlusCircleIcon,
  PowerIcon,
  SealCheckIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  XCircleIcon,
  type Icon,
} from "../icon";

export type ToastTone = "neutral" | "info" | "success" | "warning" | "danger";

/** A ação de que o toast fala. É ela que escolhe o ícone; a cor vem do tom, que diz como a ação terminou. */
export type ToastKind =
  | "payment"
  | "copy"
  | "duplicate"
  | "delete"
  | "archive"
  | "restore"
  | "send"
  | "approve"
  | "cancel"
  | "disconnect"
  | "connect"
  | "people"
  | "upload"
  | "download"
  | "time"
  | "pause"
  | "start"
  | "access"
  | "move"
  | "open"
  | "create"
  | "save";

/* Um ícone por ação, o mesmo em todo o sistema (2026-12-10, a pedido: "todos os toast serem o mesmo componente, um
   ícone para cada ação, cor e tudo mais"). A ordem é a da leitura: a primeira ação que o título citar ganha, então
   as mais específicas vêm antes ("desconectado" antes de "conectado", "duplicado" antes de "criado"). O radical cobre
   o que deu certo e o que falhou: "Link copiado" e "Não deu para copiar" são a mesma ação, em tons diferentes. */
const kinds: readonly { kind: ToastKind; icon: Icon; match: RegExp }[] = [
  { kind: "payment", icon: CurrencyCircleDollarIcon, match: /(pagamento|\bpag[oa]s?\b|recebid|cobrança|quitad|estorn)/ },
  { kind: "copy", icon: CopyIcon, match: /copi(ad|ar)/ },
  { kind: "duplicate", icon: CopySimpleIcon, match: /duplic/ },
  { kind: "delete", icon: TrashIcon, match: /(exclu[ií]|remov|apag|retirad|\btirar\b)/ },
  { kind: "archive", icon: ArchiveIcon, match: /arquiv(ad|ar)\b/ },
  { kind: "restore", icon: ArrowCounterClockwiseIcon, match: /(restaur|reabert|reabrir|retomad|desfeit|desfazer)/ },
  { kind: "send", icon: PaperPlaneTiltIcon, match: /(envi(ad|ar|o\b)|reenvi|publicad|publicar|compartilh|entreg|dispar)/ },
  { kind: "approve", icon: SealCheckIcon, match: /(aprovad|aprovar|assinad|assinar|conclu[ií]|finaliz|confirmad|confirmar|ganh)/ },
  { kind: "cancel", icon: XCircleIcon, match: /(cancel|recus|revog|encerr)/ },
  { kind: "disconnect", icon: PowerIcon, match: /(desconect|deslig)/ },
  { kind: "connect", icon: ArrowsClockwiseIcon, match: /(conect|sincroniz|vincul|\bligad)/ },
  { kind: "people", icon: UserPlusIcon, match: /(convid|convite|membro|\bpapel\b|permiss)/ },
  { kind: "upload", icon: UploadSimpleIcon, match: /(subiu|subir|import|anex)/ },
  { kind: "download", icon: DownloadSimpleIcon, match: /(baix|export)/ },
  { kind: "time", icon: ClockIcon, match: /(agend|cronômetro|\btempo\b|lembrete|adiad)/ },
  { kind: "pause", icon: PauseIcon, match: /paus/ },
  { kind: "start", icon: PlayIcon, match: /(no ar|ativad|ativar|\bativ[oa]\b|iniciad)/ },
  { kind: "access", icon: KeyIcon, match: /(senha|segredo|\bchave\b|token)/ },
  { kind: "move", icon: ArrowsLeftRightIcon, match: /(mover|movid|transfer|atrelad)/ },
  { kind: "open", icon: ArrowSquareOutIcon, match: /(abrir|abert[oa])/ },
  { kind: "create", icon: PlusCircleIcon, match: /(criad|criar|cadastr|adicionad|adicionar|registr|gerad|gerar)/ },
  { kind: "save", icon: FloppyDiskIcon, match: /(salv|guard|atualiz|alterad|alterar|editad|editar|renome|troc(ad|ar)|mud(ad|ar|ou))/ },
];

export const toastKindIcon = Object.fromEntries(kinds.map(({ kind, icon }) => [kind, icon])) as Record<ToastKind, Icon>;

/** A ação que o título cita, ou nada quando ele não fala de nenhuma: aí o ícone é o do tom. */
export function toastKindOf(title: string): ToastKind | null {
  const value = title.toLocaleLowerCase("pt-BR");
  return kinds.find(({ match }) => match.test(value))?.kind ?? null;
}

/* Ações que terminam sem festa: desfazer, parar e tirar não são conquista, então sem tom declarado ficam neutras. */
const QUIET: ReadonlySet<ToastKind> = new Set(["delete", "archive", "cancel", "disconnect", "pause"]);

const FAILURE = /(^não |não deu|não foi|não consegu|falh|\berro\b|inválid|demais|expirad|negad|recusad[oa] pel)/;

/**
 * O tom de quem não disse o tom: o que falhou é perigo, o que cita uma ação que constrói deu certo, e o resto fica
 * neutro. Vale só para a chamada sem `tone`; quem declara o tom manda.
 */
export function toastToneOf(title: string): ToastTone {
  const value = title.toLocaleLowerCase("pt-BR");
  if (FAILURE.test(value)) return "danger";
  const kind = toastKindOf(title);
  return kind && !QUIET.has(kind) ? "success" : "neutral";
}
