import { siteConfig } from "@/lib/metadata";

export const intakeFormUrl = (token: string) => `${siteConfig.url}/formulario/${token}`;

/** O endereço do formulário como aparece na barra do navegador da prévia, sem o protocolo e sem o link de ninguém. */
export const intakeFormAddress = () => `${siteConfig.url.replace(/^https?:\/\//, "")}/formulario`;
