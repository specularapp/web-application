import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

/*
 * O segredo de uma credencial cifrado no banco (2026-12-06), no mesmo desenho do token dos canais: AES-256-GCM com a
 * chave derivada do segredo da casa por HKDF, com rótulo próprio (as duas chaves nunca se confundem). O formato é
 * `v1.<iv>.<tag>.<cifra>` em base64url, para dar para girar a chave depois somando a versão.
 */

const VERSION = "v1";

function key() {
  return Buffer.from(hkdfSync("sha256", env.share().SHARE_LINK_SECRET, "specular-credentials", "credential-secret:v1", 32));
}

export function sealSecret(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function openSecret(sealed: string): string | null {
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
