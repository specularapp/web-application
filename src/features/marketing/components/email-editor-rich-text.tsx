"use client";

import { BracketsCurlyIcon, HighlighterIcon, LinkBreakIcon, LinkIcon, ListBulletsIcon, ListNumbersIcon, PaletteIcon, TextBIcon, TextItalicIcon, TextStrikethroughIcon, TextSubscriptIcon, TextSuperscriptIcon, TextTIcon, TextUnderlineIcon } from "@/components/ui/icon";
import { Highlight } from "@tiptap/extension-highlight";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { emailVariables, mailPalette } from "../email-blocks";
import styles from "./email-editor.module.css";
import { EmailMarkup } from "./email-markup";

const swatches = [{ label: "Cor do e-mail", value: "" }, ...mailPalette.filter((item) => !["Borda", "Névoa", "Faixa"].includes(item.label))];

/* Os destaques são tons claros de marca-texto, do documento do e-mail e não do tema. */
const highlights = [
  { label: "Sem destaque", value: "" },
  { label: "Amarelo", value: "#FFF3B0" },
  { label: "Verde", value: "#D7F5DD" },
  { label: "Azul", value: "#D6E9FF" },
  { label: "Rosa", value: "#FFDCE5" },
];

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={styles.tool} aria-label={label} title={label} aria-pressed={active} data-on={active || undefined} onMouseDown={(event) => event.preventDefault()} onClick={onClick}>
      {children}
    </button>
  );
}

/** A barra de formatação, sempre à vista sobre o bloco em edição. */
function Toolbar({ editor, inline }: { editor: Editor; inline: boolean }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      underline: current.isActive("underline"),
      strike: current.isActive("strike"),
      sup: current.isActive("superscript"),
      sub: current.isActive("subscript"),
      link: current.isActive("link"),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
    }),
  });
  const [linking, setLinking] = useState<string | null>(null);
  const chain = () => editor.chain().focus();

  const applyLink = () => {
    const href = linking?.trim();
    if (href) chain().extendMarkRange("link").setLink({ href: /^(https?:|mailto:|tel:|\{\{)/.test(href) ? href : `https://${href}` }).run();
    setLinking(null);
  };

  return (
    <div className={styles.textToolbar} role="toolbar" aria-label="Formatação do texto" onMouseDown={(event) => event.target instanceof HTMLInputElement || event.preventDefault()}>
      <Tool label="Negrito" active={state.bold} onClick={() => chain().toggleBold().run()}>
        <TextBIcon />
      </Tool>
      <Tool label="Itálico" active={state.italic} onClick={() => chain().toggleItalic().run()}>
        <TextItalicIcon />
      </Tool>
      <Tool label="Sublinhado" active={state.underline} onClick={() => chain().toggleUnderline().run()}>
        <TextUnderlineIcon />
      </Tool>
      <Tool label="Riscado" active={state.strike} onClick={() => chain().toggleStrike().run()}>
        <TextStrikethroughIcon />
      </Tool>
      <span className={styles.toolGap} />
      <DropdownMenu
        label="Cor do texto"
        triggerLabel="Cor do texto"
        icon={<PaletteIcon />}
        size="sm"
        searchable={false}
        sections={[{ id: "cor", label: "Cor do texto", items: swatches.map((swatch) => ({ id: swatch.label, label: swatch.label, media: <i className={styles.swatch} style={{ "--swatch": swatch.value || "currentColor" } as CSSProperties} />, onSelect: () => (swatch.value ? chain().setColor(swatch.value).run() : chain().unsetColor().run()) })) }]}
      />
      <DropdownMenu
        label="Destaque"
        triggerLabel="Cor de destaque"
        icon={<HighlighterIcon />}
        size="sm"
        searchable={false}
        sections={[{ id: "destaque", label: "Destaque", items: highlights.map((swatch) => ({ id: swatch.label, label: swatch.label, media: <i className={styles.swatch} style={{ "--swatch": swatch.value || "transparent" } as CSSProperties} />, onSelect: () => (swatch.value ? chain().setHighlight({ color: swatch.value }).run() : chain().unsetHighlight().run()) })) }]}
      />
      <Tool label="Sobrescrito" active={state.sup} onClick={() => chain().toggleSuperscript().run()}>
        <TextSuperscriptIcon />
      </Tool>
      <Tool label="Subscrito" active={state.sub} onClick={() => chain().toggleSubscript().run()}>
        <TextSubscriptIcon />
      </Tool>
      {!inline && (
        <>
          <span className={styles.toolGap} />
          <Tool label="Lista com marcadores" active={state.bullet} onClick={() => chain().toggleBulletList().run()}>
            <ListBulletsIcon />
          </Tool>
          <Tool label="Lista numerada" active={state.ordered} onClick={() => chain().toggleOrderedList().run()}>
            <ListNumbersIcon />
          </Tool>
        </>
      )}
      <span className={styles.toolGap} />
      {linking === null ? (
        <>
          <Tool label="Inserir link" active={state.link} onClick={() => setLinking((editor.getAttributes("link").href as string | undefined) ?? "")}>
            <LinkIcon />
          </Tool>
          {state.link && (
            <Tool label="Tirar o link" onClick={() => chain().unsetLink().run()}>
              <LinkBreakIcon />
            </Tool>
          )}
        </>
      ) : (
        <input
          type="text"
          className={styles.linkInput}
          ref={(node) => node?.focus()}
          value={linking}
          placeholder="https:// e Enter"
          aria-label="Endereço do link"
          onChange={(event) => setLinking(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              applyLink();
            }
            if (event.key === "Escape") setLinking(null);
          }}
          onBlur={applyLink}
        />
      )}
      <Tool label="Limpar formatação" onClick={() => chain().unsetAllMarks().clearNodes().run()}>
        <TextTIcon />
      </Tool>
      <DropdownMenu
        label="Adicionar variável"
        triggerLabel="Adicionar variável"
        size="sm"
        searchable={false}
        triggerContent={
          <span className={styles.variableTrigger}>
            <BracketsCurlyIcon aria-hidden="true" />
            Adicionar variável
          </span>
        }
        sections={[{ id: "vars", label: "Personalizar com", items: emailVariables.map((item) => ({ id: item.key, label: item.label, suffix: `{{${item.key}}}`, onSelect: () => chain().insertContent(`{{${item.key}}}`).run() })) }]}
      />
    </div>
  );
}

type RichTextProps = {
  html: string;
  /** Título: uma linha de texto sem parágrafos nem listas. */
  inline?: boolean;
  style: CSSProperties;
  className?: string;
  onChange: (html: string) => void;
};

/** O título vem sem <p>; o editor precisa dele, então entra embrulhado e sai sem. */
const wrapInline = (html: string) => `<p>${html}</p>`;
const unwrapInline = (html: string) =>
  html
    .replace(/<\/p>\s*<p>/g, "<br>")
    .replace(/^<p>|<\/p>$/g, "")
    .trim();

/**
 * O texto de um bloco sendo editado no lugar, com o Tiptap (o mesmo editor dos contratos). Só o bloco
 * selecionado monta o editor; os outros são HTML parado, o que deixa o e-mail leve com muitos blocos.
 */
export function RichText({ html, inline = false, style, className, onChange }: RichTextProps) {
  const editor = useEditor({
    immediatelyRender: false,
    injectCSS: false,
    extensions: [
      StarterKit.configure({ heading: false, blockquote: false, codeBlock: false, code: false, horizontalRule: false, link: { openOnClick: false, autolink: true } }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      Placeholder.configure({ placeholder: inline ? "Escreva o título" : "Escreva o texto" }),
    ],
    content: inline ? wrapInline(html) : html,
    autofocus: "end",
    onUpdate: ({ editor: current }) => onChange(inline ? unwrapInline(current.getHTML()) : current.getHTML()),
  });

  // Desfazer no editor de fora troca o HTML: o editor de texto acompanha
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const now = inline ? unwrapInline(editor.getHTML()) : editor.getHTML();
    if (now !== html) editor.commands.setContent(inline ? wrapInline(html) : html, { emitUpdate: false });
  }, [editor, html, inline]);

  if (!editor) return <EmailMarkup className={className} style={style} html={html} />;

  return (
    <div className={styles.richText}>
      <Toolbar editor={editor} inline={inline} />
      <EditorContent editor={editor} className={className} style={style} />
    </div>
  );
}
