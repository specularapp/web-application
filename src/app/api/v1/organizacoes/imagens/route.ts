/**
 * O ícone, a capa e a logo horizontal da equipe, para o aplicativo. Mesma regra da web, pelo mesmo `service.ts`: o
 * arquivo não passa por aqui, o `POST` devolve o endereço assinado no balde `organization-logos`, o aplicativo manda
 * os bytes direto para o Storage e o `PATCH` grava o endereço na equipe. O `DELETE` tira a imagem
 * e apaga o arquivo. Quem pode é o banco: só o dono e os administradores escrevem na pasta e na linha da equipe.
 */
import { imageAttachSchema, imageClearSchema, imageUploadSchema } from "@/features/organizations/schemas";
import { attachImage, clearImage, createImageUpload } from "@/features/organizations/service";
import { fromMutation, fromResult, readPayload } from "@/lib/api/domain";
import { authorizeRequest } from "@/lib/api/v1";
import { cacheTags } from "@/lib/cache/tags";

const tags = [cacheTags.organization, cacheTags.quotes];

export async function POST(request: Request) {
  const auth = await authorizeRequest(request, "team-image-upload");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, imageUploadSchema);
  if ("response" in body) return body.response;

  return fromResult(await createImageUpload(auth.session.supabase, body.data));
}

export async function PATCH(request: Request) {
  const auth = await authorizeRequest(request, "team-image-attach");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, imageAttachSchema);
  if ("response" in body) return body.response;

  return fromMutation(await attachImage(auth.session.supabase, body.data), body.data.organizationId, tags);
}

export async function DELETE(request: Request) {
  const auth = await authorizeRequest(request, "team-image-clear");
  if ("response" in auth) return auth.response;

  const body = await readPayload(request, imageClearSchema);
  if ("response" in body) return body.response;

  return fromMutation(await clearImage(auth.session.supabase, body.data), body.data.organizationId, tags);
}
