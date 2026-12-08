import "server-only";
import { requireOrganization } from "@/features/organizations/context";
import { getIssuer } from "@/features/organizations/service";
import { getIntakeForm, listFormClients, listFormProjects, listIntakeForms, listIntakeFormSubmissions } from "./service";

export async function getFormsScreenData(next = "/formularios") {
  const { supabase, organizationId } = await requireOrganization(next);
  const [forms, projects, clients] = await Promise.all([
    listIntakeForms(supabase, organizationId),
    listFormProjects(supabase, organizationId),
    listFormClients(supabase, organizationId),
  ]);
  return { forms, projects, clients };
}

export async function getFormEditorData(id?: string, next = "/formularios/novo") {
  const { supabase, organizationId } = await requireOrganization(next);
  const [form, projects, clients, issuer] = await Promise.all([
    id ? getIntakeForm(supabase, organizationId, id) : Promise.resolve(null),
    listFormProjects(supabase, organizationId),
    listFormClients(supabase, organizationId),
    getIssuer(supabase, organizationId),
  ]);
  return { form, projects, clients, organization: { name: issuer.name, logoUrl: issuer.logoUrl, bannerUrl: issuer.bannerUrl, website: issuer.website ?? null, email: issuer.email ?? null } };
}

export async function getFormResponsesData(id: string, next = `/formularios/${id}/respostas`) {
  const { supabase, organizationId } = await requireOrganization(next);
  const [form, submissions] = await Promise.all([
    getIntakeForm(supabase, organizationId, id),
    listIntakeFormSubmissions(supabase, organizationId, id),
  ]);
  return { form, submissions };
}

/** O formulário e a identidade da equipe, para a página que o mostra como o cliente vê. */
export async function getFormViewData(id: string, next = `/formularios/${id}`) {
  const { supabase, organizationId } = await requireOrganization(next);
  const [form, issuer] = await Promise.all([getIntakeForm(supabase, organizationId, id), getIssuer(supabase, organizationId)]);
  return { form, organization: { name: issuer.name, logoUrl: issuer.logoUrl, bannerUrl: issuer.bannerUrl, website: issuer.website ?? null, email: issuer.email ?? null } };
}
