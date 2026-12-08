import { AccountSkeleton } from "@/features/settings/components/settings-skeletons";

/** O perfil da equipe: a capa, a logo, o nome e as partes do formulário, como a conta. */
export default function Loading() {
  return <AccountSkeleton label="Carregando a equipe" />;
}
