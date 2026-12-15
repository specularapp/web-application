import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicClientProfileForm } from "@/features/clients/components/public-client-profile";
import { loadPublicClientProfile } from "@/features/clients/public";
import { createMetadata } from "@/lib/metadata";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const data = await loadPublicClientProfile(token);
  return createMetadata({
    title: data ? `Ficha de cadastro, ${data.organization.name}` : "Ficha de cadastro",
    description: "Preencha os seus dados para a equipe manter o seu cadastro em dia",
    path: `/ficha/${token}`,
    noIndex: true,
  });
}

export default async function ClientProfilePage({ params }: Props) {
  const { token } = await params;
  const data = await loadPublicClientProfile(token);
  if (!data) notFound();
  return <PublicClientProfileForm data={data} token={token} />;
}
