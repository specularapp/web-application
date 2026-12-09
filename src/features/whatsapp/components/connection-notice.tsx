import type { Route } from "next";
import { TextLink } from "@/components/ui/link";
import type { WhatsappModuleData } from "../types";
import styles from "./whatsapp.module.css";

/* Sem o WhatsApp conectado, o módulo guarda rascunhos e segmentos, mas nada sai: o aviso diz isso e leva à conexão. */
export function ConnectionNotice({ data }: { data: Pick<WhatsappModuleData, "connected" | "connectionError"> }) {
  if (data.connected) return null;
  return (
    <p className={styles.notice} role="status">
      <span>{data.connectionError ?? "O WhatsApp não está conectado."} Modelos ficam como rascunho e transmissões não saem até conectar.</span>
      <TextLink href={"/configuracoes/integracoes/canais" as Route}>Conectar</TextLink>
    </p>
  );
}
