import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAiUsageData } from "@/features/ai/queries";
import { FormViewScreen } from "@/features/forms/components/form-view-screen";
import { getFormViewData } from "@/features/forms/queries";
import { createMetadata } from "@/lib/metadata";

export async function generateMetadata({ params }: PageProps<"/formularios/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { form } = await getFormViewData(id);
  return createMetadata({ title: form?.title ?? "Formulário", description: "O formulário como o cliente vê, com a situação, o link e as respostas", path: `/formularios/${id}`, noIndex: true });
}

export default async function FormPage({ params }: PageProps<"/formularios/[id]">) {
  const { id } = await params;
  const [{ form, organization }, ai] = await Promise.all([getFormViewData(id), getAiUsageData()]);
  if (!form) notFound();
  return <FormViewScreen form={form} organization={organization} ai={ai} />;
}
