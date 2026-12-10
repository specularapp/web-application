"use client";

import { attachImageAction, clearImageAction, createImageUploadAction } from "./actions";
import { LOGO_BUCKET, LOGO_MAX_BYTES, logoContentTypeSchema, type ImageKind, type LogoContentType } from "./schemas";
import type { ServiceResult } from "./service";
import { callAction } from "@/lib/action";
import { imageForUpload, isSvgFile, rasterizeSvg, SOURCE_MAX_BYTES } from "@/lib/images/compress";
import { STORED_CACHE_CONTROL } from "@/lib/images/stored";

// O arquivo é reduzido e convertido para WebP no navegador e sobe direto para o Storage com URL assinada
// pelo servidor: passar a imagem por dentro da Server Action esbarraria no limite de corpo da requisição e
// ainda ocuparia o processo.
//
// O cliente do Supabase entra por importação dinâmica, e não no topo do arquivo (varredura de peso de
// 2026-09-08): este módulo é puxado pela gaveta de criar equipe e pela configuração inicial, as duas
// alcançáveis do painel, então a biblioteca inteira, 138 KB comprimidos, viajava em toda carga do painel
// para o caso de alguém escolher uma imagem. Aqui dentro ela só chega quando há arquivo de verdade
// subindo, e a função já era `async`, então nada mais muda.
export async function uploadTeamImage(
  organizationId: string,
  file: File,
  kind: ImageKind,
): Promise<ServiceResult<string>> {
  if (file.size > SOURCE_MAX_BYTES) {
    return { ok: false, error: `A imagem passa de ${Math.round(SOURCE_MAX_BYTES / (1024 * 1024))} MB` };
  }

  const prepared = await prepare(file, kind);
  if (!prepared.ok) return prepared;
  const { ready, contentType } = prepared.data;

  const signed = await callAction(createImageUploadAction({ organizationId, contentType, kind }));
  if (!signed.ok) return signed;

  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { error } = await supabase.storage
    .from(LOGO_BUCKET)
    .uploadToSignedUrl(signed.data.path, signed.data.token, ready, { contentType, cacheControl: STORED_CACHE_CONTROL });

  if (error) return { ok: false, error: "Não foi possível enviar a imagem. Tente de novo em instantes." };

  return attachImageAction({ organizationId, path: signed.data.path, kind });
}

/**
 * O arquivo pronto para subir. A logo cabe num quadrado de 512, o banner numa faixa larga e a logo horizontal numa
 * caixa larga sem corte, com a transparência guardada. Só a horizontal aceita SVG, desenhado em imagem antes de subir:
 * o balde não guarda SVG (ver `rasterizeSvg`).
 */
async function prepare(file: File, kind: ImageKind): Promise<ServiceResult<{ ready: File; contentType: LogoContentType }>> {
  let ready: File;
  if (isSvgFile(file)) {
    if (kind !== "horizontal") return { ok: false, error: "Envie a imagem em PNG, JPG ou WEBP" };
    try {
      ready = await rasterizeSvg(file, kind);
    } catch {
      return { ok: false, error: "Não deu para ler esse SVG. Exporte de novo ou envie em PNG" };
    }
  } else {
    ready = await imageForUpload(file, kind);
  }

  const contentType = logoContentTypeSchema.safeParse(ready.type);
  if (!contentType.success) return { ok: false, error: kind === "horizontal" ? "Envie a logo em SVG, PNG, JPG ou WEBP" : "Envie a imagem em PNG, JPG ou WEBP" };
  if (ready.size > LOGO_MAX_BYTES) return { ok: false, error: "A imagem passa de 2 MB" };

  return { ok: true, data: { ready, contentType: contentType.data } };
}

/** Tirar uma imagem da equipe: limpa a coluna e apaga o arquivo. */
export async function removeTeamImage(organizationId: string, kind: ImageKind): Promise<ServiceResult<undefined>> {
  return callAction(clearImageAction({ organizationId, kind }));
}
