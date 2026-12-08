"use client";

import { ImageIcon, LinkIcon, XIcon } from "@/components/ui/icon";
import { useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { createApprovalVersionAction } from "../actions";
import type { ApprovalSourceType } from "../summary";
import { uploadApprovalImages } from "../upload";
import styles from "./approval-page.module.css";

/** O que uma versão leva antes de existir: de onde vem, o nome, as notas e o endereço ou as imagens. */
export type VersionDraft = {
  sourceType: ApprovalSourceType;
  title: string;
  notes: string;
  url: string;
  files: File[];
};

export const emptyVersion = (title = ""): VersionDraft => ({ sourceType: "url", title, notes: "", url: "", files: [] });

/** A versão tem o que mostrar ao cliente: o endereço ou ao menos uma imagem. */
export const versionFilled = (draft: VersionDraft) => (draft.sourceType === "url" ? draft.url.trim() !== "" : draft.files.length > 0);

const sources = [
  { value: "url" as const, label: "Endereço do site ou protótipo" },
  { value: "images" as const, label: "Imagens" },
];

/**
 * Os campos de uma versão de aprovação (2026-12-07), divididos entre a criação da aprovação e a janela de nova versão:
 * de onde vem a entrega, o nome da versão, o endereço ou as imagens, com as miniaturas do que foi escolhido, e as notas.
 */
export function ApprovalVersionFields({ value, disabled, onChange }: { value: VersionDraft; disabled?: boolean; onChange: (next: VersionDraft) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const set = <K extends keyof VersionDraft>(key: K, next: VersionDraft[K]) => onChange({ ...value, [key]: next });

  /* As miniaturas do que foi escolhido, com o endereço local de cada arquivo, devolvido ao trocar a escolha. */
  const previews = useMemo(() => value.files.map((file) => ({ file, url: URL.createObjectURL(file) })), [value.files]);
  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews]);

  return (
    <div className={styles.fields}>
      <div className={styles.pair}>
        <Field label="Origem">
          <Select<ApprovalSourceType> label="Origem da entrega" options={sources} value={value.sourceType} disabled={disabled} onChange={(sourceType) => onChange({ ...value, sourceType, url: "", files: [] })} />
        </Field>
        <Field label="Nome da versão" required>
          <Input value={value.title} maxLength={120} placeholder="Página inicial" disabled={disabled} onChange={(event) => set("title", event.target.value)} />
        </Field>
      </div>

      {value.sourceType === "url" ? (
        <Field label="Endereço" required>
          <Input type="url" value={value.url} maxLength={800} inputMode="url" spellCheck={false} placeholder="https://" iconStart={<LinkIcon />} disabled={disabled} onChange={(event) => set("url", event.target.value)} />
        </Field>
      ) : (
        <Field label="Imagens" required>
          <div className={styles.images}>
            {previews.map((preview, index) => (
              <span key={preview.url} className={styles.image}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview.url} alt={preview.file.name} />
                <IconButton label={`Tirar ${preview.file.name}`} variant="outline" size="sm" radius="full" background="var(--glass-layer-bg)" foreground="var(--color-label)" className={styles.imageRemove} disabled={disabled} onClick={() => set("files", value.files.filter((_, position) => position !== index))}>
                  <XIcon />
                </IconButton>
              </span>
            ))}
            <Button type="button" variant="outline" size="sm" radius="md" iconStart={<ImageIcon />} className={styles.imagePick} disabled={disabled || value.files.length >= 12} onClick={() => picker.current?.click()}>
              {value.files.length === 0 ? "Escolher imagens" : "Adicionar"}
            </Button>
            <input
              ref={picker}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif"
              multiple
              className={styles.fileInput}
              aria-label="Escolher as imagens da versão"
              onChange={(event) => {
                const picked = Array.from(event.target.files ?? []);
                event.target.value = "";
                set("files", [...value.files, ...picked].slice(0, 12));
              }}
            />
          </div>
        </Field>
      )}

      <Field label="Notas">
        <Textarea value={value.notes} rows={3} maxLength={2000} placeholder="O que mudou nesta versão" disabled={disabled} onChange={(event) => set("notes", event.target.value)} />
      </Field>
    </div>
  );
}

/** Cria a versão e, quando ela é de imagens, sobe cada uma; devolve o número da versão ou o erro. */
export async function sendVersion(approvalId: string, draft: VersionDraft): Promise<{ ok: true; number: number } | { ok: false; error: string }> {
  if (draft.sourceType === "images" && draft.files.length === 0) return { ok: false, error: "Escolha ao menos uma imagem." };
  const created = await callAction(createApprovalVersionAction({ approvalId, title: draft.title, notes: draft.notes, sourceType: draft.sourceType, previewUrl: draft.sourceType === "url" ? draft.url : "" }));
  if (!created.ok) return { ok: false, error: created.error };
  if (draft.sourceType === "images") {
    const uploaded = await uploadApprovalImages(created.id, draft.files);
    if (!uploaded.ok) return { ok: false, error: uploaded.error };
  }
  return { ok: true, number: created.number };
}
