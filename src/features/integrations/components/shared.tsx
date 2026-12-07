"use client";

import { CaretDownIcon, CheckIcon, CopySimpleIcon, KeyIcon, XIcon, type Icon } from "@/components/ui/icon";
import { formatDistanceStrict, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useState } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { Text } from "@/components/ui/text";
import styles from "./integrations.module.css";

export const ago = (iso: string) => formatDistanceStrict(parseISO(iso), new Date(), { locale: ptBR, addSuffix: true });

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

export const normalize = (text: string) => text.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");

export function useCopy() {
  const { toast } = useToast();
  return async (text: string, title = "Copiado") => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title, description: text.length > 80 ? `${text.slice(0, 80)}…` : text, tone: "success" });
    } catch {
      toast({ title: "Não deu para copiar", description: text, tone: "warning" });
    }
  };
}

export type SecretReveal = { title: string; description: string; secret: string; example?: { label: string; code: string } };

/**
 * O segredo aparece uma vez só (2026-10-29, como na Le Ange): ao criar e ao renovar. A janela diz isso antes do
 * valor, deixa copiar com um toque e só fecha pelo "Já copiei", que é o que a pessoa precisa ter feito.
 */
export function SecretDialog({ reveal, onClose }: { reveal: SecretReveal | null; onClose: () => void }) {
  const copy = useCopy();
  const [copied, setCopied] = useState(false);

  const close = () => {
    setCopied(false);
    onClose();
  };

  return (
    <Dialog open={reveal !== null} onClose={close} label={reveal?.title ?? "Segredo"} size="md" surface="solid" focusOnOpen={false}>
      {reveal && (
        <>
          <DialogHeader
            title={reveal.title}
            description={reveal.description}
            before={
              <span className={styles.dialogMark} aria-hidden="true">
                <KeyIcon />
              </span>
            }
            onClose={close}
          />
          <div className={styles.dialogBody}>
            <Text variant="footnote" className={styles.warning}>
              Copie agora. Por segurança o valor não fica guardado e não aparece de novo; se perder, renove.
            </Text>
            <div className={styles.secret}>
              <code>{reveal.secret}</code>
              <Button
                variant="outline"
                size="sm"
                radius="md"
                iconStart={copied ? <CheckIcon /> : <CopySimpleIcon />}
                onClick={() => void copy(reveal.secret).then(() => setCopied(true))}
              >
                {copied ? "Copiado" : "Copiar"}
              </Button>
            </div>
            {reveal.example && (
              <div className={styles.docBlock}>
                <div className={styles.codeHead}>
                  <Text as="h3" variant="subheadline" weight="semibold">
                    {reveal.example.label}
                  </Text>
                  <Button variant="ghost" size="sm" radius="md" iconStart={<CopySimpleIcon />} onClick={() => void copy(reveal.example?.code ?? "")}>
                    Copiar exemplo
                  </Button>
                </div>
                <pre className={styles.code}>{reveal.example.code}</pre>
              </div>
            )}
          </div>
          <DialogFooter mobile="always">
            <Button size="sm" radius="md" onClick={close}>
              Já copiei
            </Button>
          </DialogFooter>
        </>
      )}
    </Dialog>
  );
}

export type Choice = { id: string; label: string; description: string };

/** Um grupo da lista: o nome, o glifo do domínio e quais opções caem nele. */
export type ChoiceGroup = { label: string; icon: Icon; match: (id: string) => boolean };

/** Um atalho no fim da lista, que troca a escolha inteira de uma vez. */
export type ChoiceShortcut = { label: string; icon: Icon; ids: readonly string[] };

/** Como o campo fala da escolha fechado: todas, nenhuma, ou os nomes. */
export type ChoiceWords = { all: string; empty: string };

/**
 * A escolha de vários de uma lista (2026-12-06, a pedido: "deixe como dropdown para seleção e deixe a interface
 * melhor", nos eventos do webhook e depois nas permissões da chave): um campo que abre o leque da casa com as opções
 * em interruptores, agrupadas por área, e os atalhos no fim; embaixo, as escolhidas em fichas com o × de tirar, no
 * desenho do seletor de ferramentas do projeto. O rótulo da opção dentro do grupo pode ser curto (`short`), porque
 * o grupo já diz a área; a ficha usa o rótulo inteiro.
 */
export function ChoicePicker({
  label,
  menuLabel,
  options,
  groups,
  value,
  onChange,
  shortcuts,
  words,
  short = (option) => option.label,
  disabled,
  error,
}: {
  label: string;
  menuLabel: string;
  options: readonly Choice[];
  groups: readonly ChoiceGroup[];
  value: string[];
  onChange: (next: string[]) => void;
  shortcuts: readonly ChoiceShortcut[];
  words: ChoiceWords;
  short?: (option: Choice) => string;
  disabled?: boolean;
  error?: string;
}) {
  const toggle = (id: string, checked: boolean) => onChange(checked ? [...value, id] : value.filter((item) => item !== id));
  const chosen = options.filter((option) => value.includes(option.id));
  const groupOf = (id: string) => groups.find((group) => group.match(id));

  const summary =
    chosen.length === 0
      ? words.empty
      : chosen.length === options.length
        ? words.all
        : chosen.length <= 2
          ? chosen.map((option) => option.label).join(" e ")
          : `${chosen
              .slice(0, 2)
              .map((option) => option.label)
              .join(", ")} e mais ${chosen.length - 2}`;

  const sections: DropdownSection[] = [
    ...groups
      .map((group) => ({
        id: group.label,
        label: group.label,
        items: options
          .filter((option) => group.match(option.id))
          .map((option) => ({ kind: "toggle" as const, id: option.id, label: short(option), icon: group.icon, checked: value.includes(option.id), onChange: (checked: boolean) => toggle(option.id, checked) })),
      }))
      .filter((section) => section.items.length > 0),
    {
      id: "atalhos",
      items: shortcuts.map((shortcut) => ({ id: shortcut.label, label: shortcut.label, icon: shortcut.icon, keepOpen: true, onSelect: () => onChange([...shortcut.ids]) })),
    },
  ];

  return (
    <div className={styles.picker}>
      <Field label={label} required error={error}>
        <span className={styles.pickerField} data-disabled={disabled || undefined} data-invalid={error ? "" : undefined}>
          <DropdownMenu
            label={menuLabel}
            triggerLabel={`${label}: ${summary}`}
            searchable={false}
            sections={sections}
            triggerContent={
              <span className={styles.pickerTrigger}>
                <Text as="span" variant="subheadline" tone={chosen.length === 0 ? "tertiary" : undefined} truncate>
                  {summary}
                </Text>
                <span className={styles.pickerCount}>
                  {chosen.length} de {options.length}
                  <CaretDownIcon aria-hidden="true" weight="bold" />
                </span>
              </span>
            }
          />
        </span>
      </Field>

      {chosen.length > 0 && (
        <ul className={styles.pickerChips} aria-label={`${label}: escolhidas`}>
          {chosen.map((option) => {
            const Glyph = groupOf(option.id)?.icon;
            return (
              <li key={option.id} className={styles.pickerChip}>
                {Glyph && <Glyph aria-hidden="true" />}
                <Text as="span" variant="footnote" weight="medium" truncate>
                  {option.label}
                </Text>
                <button type="button" className={styles.pickerChipRemove} aria-label={`Tirar ${option.label}`} disabled={disabled} onClick={() => toggle(option.id, false)}>
                  <XIcon weight="bold" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

