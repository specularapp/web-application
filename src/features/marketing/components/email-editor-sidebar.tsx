"use client";

import { useDraggable } from "@dnd-kit/core";
import { ArrowsVerticalIcon, CodeIcon, CursorClickIcon, GearSixIcon, ImageIcon, ListBulletsIcon, ListIcon, MinusIcon, ParagraphIcon, RowsIcon, ShareNetworkIcon, SquaresFourIcon, TableIcon, TextHIcon, VideoIcon, type Icon } from "@/components/ui/icon";
import type { CSSProperties } from "react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberStep } from "@/components/ui/number-step";
import { Select } from "@/components/ui/select";
import { useTabList } from "@/hooks/use-tab-list";
import { blockSpecs, fontOptions, rowLayouts } from "../email-blocks";
import type { Block, EmailDocument, EmailSettings, Row } from "../email-document";
import { LayoutPreview, SwitchRow } from "./email-editor-controls";
import { BlockProperties, MailColor, RowProperties } from "./email-editor-properties";
import styles from "./email-editor.module.css";
import type { Selection } from "./use-email-doc";

export type SidebarTab = "content" | "rows" | "settings";

const panelTabs: { value: SidebarTab; label: string; icon: Icon }[] = [
  { value: "content", label: "Conteúdo", icon: SquaresFourIcon },
  { value: "rows", label: "Linhas", icon: RowsIcon },
  { value: "settings", label: "Ajustes", icon: GearSixIcon },
];

const tabValues = panelTabs.map((item) => item.value);

const icons: Record<string, Icon> = {
  Título: TextHIcon,
  Parágrafo: ParagraphIcon,
  Lista: ListBulletsIcon,
  Imagem: ImageIcon,
  Botão: CursorClickIcon,
  Tabela: TableIcon,
  Divisor: MinusIcon,
  Espaçador: ArrowsVerticalIcon,
  "Redes sociais": ShareNetworkIcon,
  Menu: ListIcon,
  Vídeo: VideoIcon,
  HTML: CodeIcon,
};

function PaletteBlock({ label, onAdd }: { label: string; onAdd: (label: string) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `palette-block:${label}`, data: { type: "palette-block", label } });
  const Glyph = icons[label] ?? SquaresFourIcon;
  return (
    <button type="button" ref={setNodeRef} className={styles.paletteItem} data-dragging={isDragging || undefined} title="Arraste para o e-mail ou clique para adicionar" onClick={() => onAdd(label)} {...listeners} {...attributes}>
      <Glyph aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

function PaletteRow({ layout, label, onAdd }: { layout: number[]; label: string; onAdd: (layout: number[]) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `palette-row:${layout.join("-")}`, data: { type: "palette-row", layout, label } });
  return (
    <button type="button" ref={setNodeRef} className={styles.paletteRow} data-dragging={isDragging || undefined} aria-label={label} title={`${label}, arraste ou clique`} onClick={() => onAdd(layout)} {...listeners} {...attributes}>
      <LayoutPreview layout={layout} />
    </button>
  );
}

/** A identidade do e-mail em um clique: fundo, papel, tinta, cor dos links e fonte. O que bate com o que está em uso aparece marcado. */
const themes: { id: string; name: string; caption: string; settings: Pick<EmailSettings, "background" | "contentBackground" | "textColor" | "linkColor" | "fontFamily"> }[] = [
  { id: "claro", name: "Claro", caption: "Branco e azul", settings: { background: "#F2F2F7", contentBackground: "#FFFFFF", textColor: "#1C1C1E", linkColor: "#0A84FF", fontFamily: "Arial, Helvetica, sans-serif" } },
  { id: "papel", name: "Papel", caption: "Creme com serifa", settings: { background: "#F4F1EA", contentBackground: "#FFFDF8", textColor: "#2B2A27", linkColor: "#B4532A", fontFamily: "Georgia, 'Times New Roman', serif" } },
  { id: "noite", name: "Noite", caption: "Escuro e ciano", settings: { background: "#111113", contentBackground: "#1C1C1E", textColor: "#F2F2F7", linkColor: "#64D2FF", fontFamily: "Arial, Helvetica, sans-serif" } },
];

const themeOf = (settings: EmailSettings) =>
  themes.find((theme) => (Object.keys(theme.settings) as (keyof typeof theme.settings)[]).every((key) => String(settings[key]).toUpperCase() === String(theme.settings[key]).toUpperCase()))?.id ?? null;

function SettingsForm({ settings, onChange }: { settings: EmailSettings; onChange: (patch: Partial<EmailSettings>, key?: string) => void }) {
  const current = themeOf(settings);
  return (
    <div className={styles.props}>
      <section className={styles.propsSection}>
        <h3>Identidade</h3>
        <div className={styles.themes} role="radiogroup" aria-label="Identidade do e-mail">
          {themes.map((theme) => (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={current === theme.id}
              className={styles.theme}
              data-active={current === theme.id || undefined}
              onClick={() => onChange(theme.settings)}
            >
              <span className={styles.themePreview} style={{ background: theme.settings.background } as CSSProperties} aria-hidden="true">
                <span style={{ background: theme.settings.contentBackground }}>
                  <i style={{ background: theme.settings.textColor }} />
                  <i style={{ background: theme.settings.textColor, opacity: 0.35 }} />
                  <b style={{ background: theme.settings.linkColor }} />
                </span>
              </span>
              <span className={styles.themeName}>
                <strong>{theme.name}</strong>
                <small>{theme.caption}</small>
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className={styles.propsSection}>
        <h3>Página</h3>
        <div className={styles.propRow}>
          <span>Largura do conteúdo</span>
          <NumberStep label="Largura do conteúdo" value={settings.width} min={480} max={800} step={20} unit="px" onChange={(width) => onChange({ width }, "settings:width")} />
        </div>
        <div className={styles.propRow}>
          <span>Fundo da página</span>
          <MailColor label="Fundo da página" value={settings.background} onChange={(background) => onChange({ background }, "settings:bg")} />
        </div>
        <div className={styles.propRow}>
          <span>Fundo do conteúdo</span>
          <MailColor label="Fundo do conteúdo" value={settings.contentBackground} onChange={(contentBackground) => onChange({ contentBackground }, "settings:content")} />
        </div>
      </section>
      <section className={styles.propsSection}>
        <h3>Texto</h3>
        <Field label="Fonte">
          <Select label="Fonte" size="sm" options={fontOptions} value={settings.fontFamily} onChange={(fontFamily) => onChange({ fontFamily })} />
        </Field>
        <div className={styles.propRow}>
          <span>Cor do texto</span>
          <MailColor label="Cor do texto" value={settings.textColor} onChange={(textColor) => onChange({ textColor }, "settings:text")} />
        </div>
        <div className={styles.propRow}>
          <span>Cor dos links</span>
          <MailColor label="Cor dos links" value={settings.linkColor} onChange={(linkColor) => onChange({ linkColor }, "settings:link")} />
        </div>
      </section>
      <section className={styles.propsSection}>
        <h3>Rodapé</h3>
        <SwitchRow title="Ver como página web" description="O link no topo, para quem não vê o e-mail direito." checked={settings.webVersion} onChange={(webVersion) => onChange({ webVersion })} />
        <Field label="Quem envia">
          <Input size="sm" value={settings.footer.company} onChange={(event) => onChange({ footer: { ...settings.footer, company: event.target.value } }, "settings:company")} />
        </Field>
        <Field label="Endereço ou contato">
          <Input size="sm" value={settings.footer.address} onChange={(event) => onChange({ footer: { ...settings.footer, address: event.target.value } }, "settings:address")} />
        </Field>
      </section>
    </div>
  );
}

type SidebarProps = {
  tab: SidebarTab;
  onTab: (tab: SidebarTab) => void;
  doc: EmailDocument;
  selection: Selection;
  selectedBlock: Block | null;
  selectedRow: Row | null;
  onAddBlock: (label: string) => void;
  onAddRow: (layout: number[]) => void;
  onBlock: (patch: Partial<Block>, key?: string) => void;
  onRow: (patch: Partial<Row>, key?: string) => void;
  onRowLayout: (layout: number[]) => void;
  onSettings: (patch: Partial<EmailSettings>, key?: string) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onClose: () => void;
};

/**
 * O painel do editor: as abas Conteúdo (os blocos para arrastar ou clicar), Linhas (os layouts de coluna) e
 * Ajustes (o e-mail inteiro). Com algo selecionado, o painel vira as propriedades dele.
 */
export function Sidebar(props: SidebarProps) {
  const { tab, onTab, selection, selectedBlock, selectedRow } = props;
  const tabs = useTabList(tabValues, tab, onTab);

  if (selection && (selectedBlock || selectedRow)) {
    return (
      <aside className={styles.sidebar} aria-label="Propriedades">
        {selectedBlock ? (
          <BlockProperties block={selectedBlock} onChange={props.onBlock} onDuplicate={props.onDuplicate} onRemove={props.onRemove} onClose={props.onClose} />
        ) : (
          selectedRow && <RowProperties row={selectedRow} onChange={props.onRow} onLayout={props.onRowLayout} onDuplicate={props.onDuplicate} onRemove={props.onRemove} onClose={props.onClose} />
        )}
      </aside>
    );
  }

  return (
    <aside className={styles.sidebar} aria-label="Painel do editor">
      <div className={styles.sideTabs} aria-label="Partes do painel" {...tabs.listProps}>
        {panelTabs.map(({ value, label, icon: Glyph }) => (
          <button key={value} type="button" className={styles.sideTab} {...tabs.tabProps(value)} onClick={() => onTab(value)}>
            <Glyph aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <div className={styles.sideBody}>
        {tab === "content" && (
          <>
            <div className={styles.palette}>
              {blockSpecs.map((spec) => (
                <PaletteBlock key={spec.label} label={spec.label} onAdd={props.onAddBlock} />
              ))}
            </div>
          </>
        )}
        {tab === "rows" && (
          <>
            <div className={styles.rowPalette}>
              {rowLayouts.map((item) => (
                <PaletteRow key={item.label} layout={item.layout} label={item.label} onAdd={props.onAddRow} />
              ))}
            </div>
          </>
        )}
        {tab === "settings" && <SettingsForm settings={props.doc.settings} onChange={props.onSettings} />}
      </div>
    </aside>
  );
}
