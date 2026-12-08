"use client";

import { CopyIcon, ImageIcon, PlusIcon, TextAlignCenterIcon, TextAlignLeftIcon, TextAlignRightIcon, TrashIcon, UploadSimpleIcon, XIcon } from "@/components/ui/icon";
import { useRef } from "react";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { ColorInput, type ColorInputProps } from "@/components/ui/color-input";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { NumberStep } from "@/components/ui/number-step";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { blockLabel, mailPalette, rowLayouts, socialLabels } from "../email-blocks";
import type { Align, Block, Row, SocialNetwork, Spacing } from "../email-document";
import { LayoutPreview, Prop, PropSection as Section, SwitchRow } from "./email-editor-controls";
import styles from "./email-editor.module.css";

type Patch = (patch: Partial<Block>, key?: string) => void;

/** O teto de uma imagem enviada do computador: acima disso o e-mail demora a abrir e o Gmail corta a mensagem. */
const IMAGE_LIMIT = 1_500_000;

/** O campo de cor do editor, já com as cores prontas do e-mail. */
export function MailColor(props: Omit<ColorInputProps, "palette" | "paletteLabel">) {
  return <ColorInput {...props} palette={mailPalette} paletteLabel="Cores do e-mail" />;
}

function AlignPicker({ value, onChange }: { value: Align; onChange: (align: Align) => void }) {
  return (
    <SegmentedControl
      label="Alinhamento"
      value={value}
      onChange={onChange}
      options={[
        { value: "left", title: "À esquerda", label: <TextAlignLeftIcon aria-label="À esquerda" /> },
        { value: "center", title: "Ao centro", label: <TextAlignCenterIcon aria-label="Ao centro" /> },
        { value: "right", title: "À direita", label: <TextAlignRightIcon aria-label="À direita" /> },
      ]}
    />
  );
}

/** O espaço interno: em cima, embaixo e dos lados, com o "lados iguais" que é o caso de quase sempre. */
function SpacingProps({ value, onChange }: { value: Spacing; onChange: (spacing: Spacing) => void }) {
  return (
    <Section title="Espaçamento">
      <Prop label="Em cima">
        <NumberStep label="Espaço em cima" value={value.top} max={120} step={4} unit="px" onChange={(top) => onChange({ ...value, top })} />
      </Prop>
      <Prop label="Embaixo">
        <NumberStep label="Espaço embaixo" value={value.bottom} max={120} step={4} unit="px" onChange={(bottom) => onChange({ ...value, bottom })} />
      </Prop>
      <Prop label="Laterais">
        <NumberStep label="Espaço dos lados" value={value.left} max={120} step={4} unit="px" onChange={(side) => onChange({ ...value, left: side, right: side })} />
      </Prop>
    </Section>
  );
}

/** De onde vem a imagem: enviada do computador (vai embutida no e-mail) ou pelo endereço dela na web. */
function ImageSource({ src, onChange }: { src: string; onChange: (src: string) => void }) {
  const { toast } = useToast();
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className={styles.imageSource}>
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia da imagem escolhida, que pode vir embutida
          <img src={src} alt="" />
        ) : (
          <span>
            <ImageIcon aria-hidden="true" />
            Nenhuma imagem
          </span>
        )}
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(event) => {
            const chosen = event.target.files?.[0];
            event.target.value = "";
            if (!chosen) return;
            if (chosen.size > IMAGE_LIMIT) return toast({ title: "Imagem pesada demais", description: "Use até 1,5 MB. Imagem grande demora a abrir e o Gmail corta o e-mail.", tone: "warning" });
            const reader = new FileReader();
            reader.onload = () => onChange(String(reader.result));
            reader.readAsDataURL(chosen);
          }}
        />
        <div className={styles.imageActions}>
          <Button size="sm" radius="md" variant="outline" iconStart={<UploadSimpleIcon />} onClick={() => file.current?.click()}>
            {src ? "Trocar imagem" : "Enviar do computador"}
          </Button>
          {src && (
            <Button size="sm" radius="md" variant="ghost" onClick={() => onChange("")}>
              Tirar
            </Button>
          )}
        </div>
      </div>
      <Field label="Ou o endereço da imagem">
        <Input size="sm" value={src.startsWith("data:") ? "" : src} placeholder={src.startsWith("data:") ? "Enviada do computador" : "https://"} onChange={(event) => onChange(event.target.value.trim())} />
      </Field>
    </>
  );
}

function KindProps({ block, onChange }: { block: Block; onChange: Patch }) {
  const key = (field: string) => `${block.id}:${field}`;
  switch (block.kind) {
    case "heading":
      return (
        <Section title="Título">
          <Prop label="Nível">
            <SegmentedControl label="Nível do título" value={String(block.level) as "1" | "2" | "3"} onChange={(level) => onChange({ level: Number(level) as 1 | 2 | 3, size: { 1: 26, 2: 21, 3: 17 }[Number(level) as 1 | 2 | 3] })} options={[{ value: "1", label: "H1" }, { value: "2", label: "H2" }, { value: "3", label: "H3" }]} />
          </Prop>
          <Prop label="Tamanho">
            <NumberStep label="Tamanho da fonte" value={block.size} min={12} max={64} unit="px" onChange={(size) => onChange({ size }, key("size"))} />
          </Prop>
          <Prop label="Alinhamento">
            <AlignPicker value={block.align} onChange={(align) => onChange({ align })} />
          </Prop>
          <Prop label="Cor">
            <MailColor label="Cor do título" value={block.color} allowEmpty onChange={(color) => onChange({ color }, key("color"))} />
          </Prop>
          <p className={styles.propHint}>Clique no título, no e-mail, para escrever.</p>
        </Section>
      );
    case "text":
      return (
        <Section title="Texto">
          <Prop label="Tamanho">
            <NumberStep label="Tamanho da fonte" value={block.size} min={10} max={32} unit="px" onChange={(size) => onChange({ size }, key("size"))} />
          </Prop>
          <Prop label="Entrelinha">
            <NumberStep label="Entrelinha" value={Math.round(block.lineHeight * 10)} min={10} max={24} onChange={(value) => onChange({ lineHeight: value / 10 }, key("line"))} />
          </Prop>
          <Prop label="Alinhamento">
            <AlignPicker value={block.align} onChange={(align) => onChange({ align })} />
          </Prop>
          <Prop label="Cor">
            <MailColor label="Cor do texto" value={block.color} allowEmpty onChange={(color) => onChange({ color }, key("color"))} />
          </Prop>
          <p className={styles.propHint}>Clique no texto para escrever. A barra tem negrito, cores, link, listas e variáveis como {"{{primeiro_nome}}"}.</p>
        </Section>
      );
    case "image":
      return (
        <Section title="Imagem">
          <ImageSource src={block.src} onChange={(src) => onChange({ src })} />
          <Field label="Texto alternativo">
            <Input size="sm" value={block.alt} placeholder="O que a imagem mostra" onChange={(event) => onChange({ alt: event.target.value }, key("alt"))} />
          </Field>
          <Field label="Link ao clicar">
            <Input size="sm" value={block.href} placeholder="https://" onChange={(event) => onChange({ href: event.target.value.trim() }, key("href"))} />
          </Field>
          <Prop label="Largura">
            <NumberStep label="Largura da imagem" value={block.width} min={10} max={100} step={5} unit="%" onChange={(width) => onChange({ width }, key("width"))} />
          </Prop>
          <Prop label="Alinhamento">
            <AlignPicker value={block.align} onChange={(align) => onChange({ align })} />
          </Prop>
          <Prop label="Cantos">
            <NumberStep label="Arredondamento" value={block.radius} max={40} step={2} unit="px" onChange={(radius) => onChange({ radius }, key("radius"))} />
          </Prop>
        </Section>
      );
    case "button":
      return (
        <Section title="Botão">
          <Field label="Texto do botão">
            <Input size="sm" value={block.label} maxLength={40} onChange={(event) => onChange({ label: event.target.value }, key("label"))} />
          </Field>
          <Field label="Link">
            <Input size="sm" value={block.href} placeholder="https://" onChange={(event) => onChange({ href: event.target.value.trim() }, key("href"))} />
          </Field>
          <Prop label="Cor do botão">
            <MailColor label="Cor do botão" value={block.color} onChange={(color) => onChange({ color }, key("color"))} />
          </Prop>
          <Prop label="Cor do texto">
            <MailColor label="Cor do texto do botão" value={block.textColor} onChange={(textColor) => onChange({ textColor }, key("ink"))} />
          </Prop>
          <Prop label="Tamanho">
            <NumberStep label="Tamanho do texto" value={block.size} min={11} max={24} unit="px" onChange={(size) => onChange({ size }, key("size"))} />
          </Prop>
          <Prop label="Cantos">
            <NumberStep label="Arredondamento" value={block.radius} max={40} step={2} unit="px" onChange={(radius) => onChange({ radius }, key("radius"))} />
          </Prop>
          <Prop label="Alinhamento">
            <AlignPicker value={block.align} onChange={(align) => onChange({ align })} />
          </Prop>
          <SwitchRow title="Largura total" description="O botão ocupa a coluna inteira, melhor para tocar no celular." checked={block.fullWidth} onChange={(fullWidth) => onChange({ fullWidth })} />
        </Section>
      );
    case "divider":
      return (
        <Section title="Divisor">
          <Prop label="Estilo">
            <SegmentedControl label="Estilo da linha" value={block.style} onChange={(style) => onChange({ style })} options={[{ value: "solid", label: "Contínua" }, { value: "dashed", label: "Tracejada" }, { value: "dotted", label: "Pontilhada" }]} />
          </Prop>
          <Prop label="Espessura">
            <NumberStep label="Espessura" value={block.thickness} min={1} max={10} unit="px" onChange={(thickness) => onChange({ thickness }, key("thick"))} />
          </Prop>
          <Prop label="Largura">
            <NumberStep label="Largura" value={block.width} min={10} max={100} step={5} unit="%" onChange={(width) => onChange({ width }, key("width"))} />
          </Prop>
          <Prop label="Cor">
            <MailColor label="Cor da linha" value={block.color} onChange={(color) => onChange({ color }, key("color"))} />
          </Prop>
        </Section>
      );
    case "spacer":
      return (
        <Section title="Espaçador">
          <Prop label="Altura">
            <NumberStep label="Altura" value={block.height} min={4} max={200} step={4} unit="px" onChange={(height) => onChange({ height }, key("height"))} />
          </Prop>
        </Section>
      );
    case "social": {
      const all: SocialNetwork[] = ["instagram", "whatsapp", "facebook", "youtube", "tiktok", "site"];
      const missing = all.filter((network) => !block.links.some((link) => link.network === network));
      return (
        <Section title="Redes sociais">
          {block.links.map((link, index) => (
            <div key={link.network} className={styles.listRow}>
              <Field label={socialLabels[link.network]}>
                <Input size="sm" value={link.url} onChange={(event) => onChange({ links: block.links.map((item, position) => (position === index ? { ...item, url: event.target.value.trim() } : item)) }, key(`url-${index}`))} />
              </Field>
              <IconButton label={`Tirar ${socialLabels[link.network]}`} variant="ghost" size="sm" onClick={() => onChange({ links: block.links.filter((_, position) => position !== index) })}>
                <TrashIcon />
              </IconButton>
            </div>
          ))}
          {missing.length > 0 && (
            <Select label="Adicionar rede" size="sm" placeholder="Adicionar rede" options={missing.map((network) => ({ value: network, label: socialLabels[network] }))} onChange={(network) => onChange({ links: [...block.links, { network, url: "https://" }] })} />
          )}
          <Prop label="Estilo">
            <SegmentedControl label="Estilo dos ícones" value={block.style} onChange={(style) => onChange({ style })} options={[{ value: "color", label: "Cores" }, { value: "dark", label: "Escuro" }, { value: "light", label: "Claro" }]} />
          </Prop>
          <Prop label="Tamanho">
            <NumberStep label="Tamanho dos ícones" value={block.size} min={20} max={56} step={2} unit="px" onChange={(size) => onChange({ size }, key("size"))} />
          </Prop>
          <Prop label="Alinhamento">
            <AlignPicker value={block.align} onChange={(align) => onChange({ align })} />
          </Prop>
        </Section>
      );
    }
    case "menu":
      return (
        <Section title="Menu">
          {block.items.map((item, index) => (
            <div key={index} className={styles.listRow}>
              <Input size="sm" value={item.label} aria-label="Texto do item" onChange={(event) => onChange({ items: block.items.map((entry, position) => (position === index ? { ...entry, label: event.target.value } : entry)) }, key(`label-${index}`))} />
              <Input size="sm" value={item.href} aria-label="Link do item" onChange={(event) => onChange({ items: block.items.map((entry, position) => (position === index ? { ...entry, href: event.target.value.trim() } : entry)) }, key(`href-${index}`))} />
              <IconButton label="Tirar o item" variant="ghost" size="sm" onClick={() => onChange({ items: block.items.filter((_, position) => position !== index) })}>
                <TrashIcon />
              </IconButton>
            </div>
          ))}
          {block.items.length < 6 && (
            <Button size="sm" variant="ghost" iconStart={<PlusIcon />} onClick={() => onChange({ items: [...block.items, { label: "Novo item", href: "https://" }] })}>
              Adicionar item
            </Button>
          )}
          <Prop label="Cor">
            <MailColor label="Cor dos links" value={block.color} onChange={(color) => onChange({ color }, key("color"))} />
          </Prop>
          <Prop label="Alinhamento">
            <AlignPicker value={block.align} onChange={(align) => onChange({ align })} />
          </Prop>
        </Section>
      );
    case "video":
      return (
        <Section title="Vídeo">
          <p className={styles.propHint}>E-mail não toca vídeo. Vai a capa com o play, que abre o vídeo no navegador.</p>
          <Field label="Link do vídeo">
            <Input size="sm" value={block.url} placeholder="YouTube, Instagram ou Vimeo" onChange={(event) => onChange({ url: event.target.value.trim() }, key("url"))} />
          </Field>
          <ImageSource src={block.thumbnail} onChange={(thumbnail) => onChange({ thumbnail })} />
          <Field label="Texto alternativo">
            <Input size="sm" value={block.alt} onChange={(event) => onChange({ alt: event.target.value }, key("alt"))} />
          </Field>
        </Section>
      );
    case "table":
      return (
        <Section title="Tabela">
          <Prop label="Colunas">
            <NumberStep label="Colunas" value={block.cells[0]?.length ?? 1} min={1} max={6} onChange={(count) => onChange({ cells: block.cells.map((row) => Array.from({ length: count }, (_, index) => row[index] ?? "")) })} />
          </Prop>
          <Prop label="Linhas">
            <NumberStep label="Linhas" value={block.cells.length} min={1} max={20} onChange={(count) => onChange({ cells: Array.from({ length: count }, (_, index) => block.cells[index] ?? Array.from({ length: block.cells[0]?.length ?? 1 }, () => "")) })} />
          </Prop>
          <div className={styles.cellGrid} style={{ gridTemplateColumns: `repeat(${block.cells[0]?.length ?? 1}, minmax(0, 1fr))` }}>
            {block.cells.flatMap((row, rowIndex) =>
              row.map((cell, cellIndex) => (
                <input
                  type="text"
                  key={`${rowIndex}-${cellIndex}`}
                  value={cell}
                  aria-label={`Linha ${rowIndex + 1}, coluna ${cellIndex + 1}`}
                  data-header={(block.header && rowIndex === 0) || undefined}
                  onChange={(event) => onChange({ cells: block.cells.map((entries, r) => (r === rowIndex ? entries.map((value, c) => (c === cellIndex ? event.target.value : value)) : entries)) }, key(`cell-${rowIndex}-${cellIndex}`))}
                />
              )),
            )}
          </div>
          <SwitchRow title="Linha de cabeçalho" checked={block.header} onChange={(header) => onChange({ header })} />
          <SwitchRow title="Linhas listradas" checked={block.striped} onChange={(striped) => onChange({ striped })} />
          <Prop label="Fundo do cabeçalho">
            <MailColor label="Fundo do cabeçalho" value={block.headerBackground} onChange={(headerBackground) => onChange({ headerBackground }, key("head"))} />
          </Prop>
          <Prop label="Bordas">
            <MailColor label="Cor das bordas" value={block.borderColor} onChange={(borderColor) => onChange({ borderColor }, key("border"))} />
          </Prop>
          <Prop label="Tamanho do texto">
            <NumberStep label="Tamanho do texto" value={block.size} min={10} max={20} unit="px" onChange={(size) => onChange({ size }, key("size"))} />
          </Prop>
        </Section>
      );
    case "html":
      return (
        <Section title="HTML">
          <Textarea rows={14} value={block.code} spellCheck={false} className={styles.code} aria-label="Código HTML" onChange={(event) => onChange({ code: event.target.value }, key("code"))} />
          <p className={styles.propHint}>Use tabelas e estilos em linha, que é o que todo leitor de e-mail entende. Script e formulário são removidos pelos provedores.</p>
        </Section>
      );
  }
}

type BlockPropertiesProps = { block: Block; onChange: Patch; onDuplicate: () => void; onRemove: () => void; onClose: () => void };

/** As propriedades do bloco selecionado: as do tipo dele, o espaçamento e o fundo. */
export function BlockProperties({ block, onChange, onDuplicate, onRemove, onClose }: BlockPropertiesProps) {
  return (
    <>
      <PropsHead title={`Propriedades ${blockLabel(block) === "Imagem" ? "da" : "do"} ${blockLabel(block).toLowerCase()}`} onDuplicate={onDuplicate} onRemove={onRemove} onClose={onClose} />
      <div className={styles.props}>
        <KindProps block={block} onChange={onChange} />
        {block.kind !== "spacer" && <SpacingProps value={block.padding} onChange={(padding) => onChange({ padding }, `${block.id}:padding`)} />}
        <Section title="Fundo">
          <Prop label="Cor de fundo">
            <MailColor label="Cor de fundo do bloco" value={block.background} allowEmpty onChange={(background) => onChange({ background }, `${block.id}:bg`)} />
          </Prop>
        </Section>
      </div>
    </>
  );
}

function PropsHead({ title, onDuplicate, onRemove, onClose }: { title: string; onDuplicate: () => void; onRemove: () => void; onClose: () => void }) {
  return (
    <header className={styles.propsHead}>
      <strong>{title}</strong>
      <IconButton label="Duplicar" variant="ghost" size="sm" onClick={onDuplicate}>
        <CopyIcon />
      </IconButton>
      <IconButton label="Excluir" variant="ghost" size="sm" onClick={onRemove}>
        <TrashIcon />
      </IconButton>
      <IconButton label="Fechar as propriedades" variant="ghost" size="sm" onClick={onClose}>
        <XIcon />
      </IconButton>
    </header>
  );
}

type RowPropertiesProps = { row: Row; onChange: (patch: Partial<Row>, key?: string) => void; onLayout: (layout: number[]) => void; onDuplicate: () => void; onRemove: () => void; onClose: () => void };

/** As propriedades da linha: as colunas, os fundos, o espaçamento e como ela se comporta no celular. */
export function RowProperties({ row, onChange, onLayout, onDuplicate, onRemove, onClose }: RowPropertiesProps) {
  return (
    <>
      <PropsHead title="Propriedades da linha" onDuplicate={onDuplicate} onRemove={onRemove} onClose={onClose} />
      <div className={styles.props}>
        <Section title="Colunas">
          <div className={styles.layoutChoices}>
            {rowLayouts.map((item) => (
              <button key={item.label} type="button" aria-label={item.label} title={item.label} aria-pressed={item.layout.join() === row.layout.join()} onClick={() => onLayout(item.layout)}>
                <LayoutPreview layout={item.layout} />
              </button>
            ))}
          </div>
          <p className={styles.propHint}>Com menos colunas, os blocos das que saem vão para a última.</p>
          <Prop label="Alinhar na vertical">
            <SegmentedControl label="Alinhamento vertical" value={row.valign} onChange={(valign) => onChange({ valign })} options={[{ value: "top", label: "Topo" }, { value: "middle", label: "Meio" }, { value: "bottom", label: "Base" }]} />
          </Prop>
        </Section>
        <Section title="Fundos">
          <Prop label="Faixa inteira">
            <MailColor label="Fundo da faixa" value={row.background} allowEmpty onChange={(background) => onChange({ background }, `${row.id}:bg`)} />
          </Prop>
          <Prop label="Área do conteúdo">
            <MailColor label="Fundo do conteúdo" value={row.contentBackground} allowEmpty onChange={(contentBackground) => onChange({ contentBackground }, `${row.id}:content`)} />
          </Prop>
        </Section>
        <SpacingProps value={row.padding} onChange={(padding) => onChange({ padding }, `${row.id}:padding`)} />
        <Section title="Celular">
          <SwitchRow title="Empilhar as colunas" description="No celular, uma coluna embaixo da outra." checked={row.stack} onChange={(stack) => onChange({ stack })} />
          <Prop label="Mostrar">
            <SegmentedControl label="Onde a linha aparece" value={row.hideOn} onChange={(hideOn) => onChange({ hideOn })} options={[{ value: "none", label: "Sempre" }, { value: "mobile", label: "Só computador" }, { value: "desktop", label: "Só celular" }]} />
          </Prop>
        </Section>
      </div>
    </>
  );
}
