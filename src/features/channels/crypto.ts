import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

/*
 * O token de acesso de um canal cifrado no banco (2026-12-06). AES-256-GCM, com a chave derivada do segredo da casa
 * por HKDF com um rótulo próprio: um vazamento do banco não manda mensagem em nome de ninguém, e o mesmo segredo
 * continua servindo aos links públicos sem que as duas chaves se confundam. O formato é `v1.<iv>.<tag>.<cifra>`, em
 * base64url, para dar para girar a chave depois somando a versão.
 */

const VERSION = "v1";

function key() {
  return Buffer.from(hkdfSync("sha256", env.share().SHARE_LINK_SECRET, "specular-channels", "channel-token:v1", 32));
}

export function sealToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function openToken(sealed: string): string | null {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
