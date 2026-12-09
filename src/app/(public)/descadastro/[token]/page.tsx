import type { Route } from "next";
import { notFound, redirect } from "next/navigation";
import { UnsubscribeView } from "@/features/marketing/components/unsubscribe-view";
import { confirmUnsubscribe, loadUnsubscribe } from "@/features/marketing/unsubscribe";
import { createMetadata } from "@/lib/metadata";
import { first } from "@/lib/utils/search-params";

export const metadata = createMetadata({ title: "Descadastro", description: "Parar de receber os e-mails de uma equipe.", noIndex: true });

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function UnsubscribePage({ params, searchParams }: Props) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  const target = await loadUnsubscribe(token);
  if (!target) notFound();

  async function confirm() {
    "use server";
    const result = await confirmUnsubscribe(token);
    redirect((result.ok ? `/descadastro/${token}?pronto=1` : `/descadastro/${token}?erro=1`) as Route);
  }

  return <UnsubscribeView email={target.email} team={target.team} done={first(query.pronto) === "1"} error={first(query.erro) === "1" ? "Não deu para concluir agora. Tente de novo em instantes." : undefined} action={confirm} />;
}
