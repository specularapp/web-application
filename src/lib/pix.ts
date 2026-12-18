/**
 * O código Pix copia e cola (BR Code estático, padrão EMV do Banco Central), para cobrar um valor por uma chave sem
 * depender de banco ou PSP (2026-12-14, a pedido: "enviar pix pelo WhatsApp"). É o mesmo código que o app do banco
 * gera ao "cobrar com valor": a chave, o valor, o nome e a cidade de quem recebe, um identificador e o CRC16 no fim.
 * Quem precisa de baixa automática do pagamento usa o código dinâmico do banco (o campo "código" da janela).
 */

export type PixKeyType = "CPF" | "CNPJ" | "EMAIL" | "PHONE" | "EVP";

export type PixCharge = {
  key: string;
  keyType: PixKeyType;
  /** Em centavos. */
  amount: number;
  merchantName: string;
  merchantCity: string;
  /** Até 25 letras e números; sem ele, "***" (o banco aceita sem identificador). */
  txid?: string;
  description?: string;
};

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/* Os campos do BR Code são ASCII: sem acento, e no tamanho que o padrão manda. */
const ascii = (value: string, max: number) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7e]/g, "")
    .trim()
    .slice(0, max);

/** A chave como o padrão pede: telefone com +55 e só dígitos, CPF e CNPJ só dígitos, e-mail em minúsculas. */
export function normalizePixKey(key: string, type: PixKeyType) {
  const trimmed = key.trim();
  if (type === "CPF" || type === "CNPJ") return trimmed.replace(/\D/g, "");
  if (type === "PHONE") {
    const digits = trimmed.replace(/\D/g, "");
    return `+${digits.startsWith("55") && digits.length > 11 ? digits : `55${digits}`}`;
  }
  if (type === "EMAIL") return trimmed.toLowerCase();
  return trimmed.toLowerCase();
}

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), em 4 dígitos hexadecimais maiúsculos, como o BR Code pede. */
function crc16(payload: string) {
  let crc = 0xffff;
  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function pixCopyPaste(charge: PixCharge) {
  const key = normalizePixKey(charge.key, charge.keyType);
  const description = charge.description ? ascii(charge.description, 40) : "";
  const account = field("00", "br.gov.bcb.pix") + field("01", key) + (description ? field("02", description) : "");
  const txid = ascii(charge.txid ?? "", 25).replace(/[^A-Za-z0-9]/g, "") || "***";
  const body =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    (charge.amount > 0 ? field("54", (charge.amount / 100).toFixed(2)) : "") +
    field("58", "BR") +
    field("59", ascii(charge.merchantName, 25) || "RECEBEDOR") +
    field("60", ascii(charge.merchantCity, 15) || "BRASIL") +
    field("62", field("05", txid)) +
    "6304";
  return body + crc16(body);
}

/**
 * Se o texto é um código Pix copia e cola de verdade: começa pelo indicador do BR Code, só tem caracteres do padrão e o
 * CRC16 do fim confere. É o que a rota do QR Code exige antes de desenhar, para não virar gerador de QR de qualquer coisa.
 */
export function isPixCode(code: string) {
  if (code.length < 30 || code.length > 512 || !code.startsWith("000201") || !/^[\x20-\x7e]+$/.test(code)) return false;
  const body = code.slice(0, -4);
  return body.endsWith("6304") && crc16(body) === code.slice(-4).toUpperCase();
}

/* Os campos de um BR Code: dois dígitos de id, dois de tamanho e o valor. */
function readFields(payload: string) {
  const fields = new Map<string, string>();
  let at = 0;
  while (at + 4 <= payload.length) {
    const id = payload.slice(at, at + 2);
    const size = Number(payload.slice(at + 2, at + 4));
    if (!Number.isInteger(size)) break;
    fields.set(id, payload.slice(at + 4, at + 4 + size));
    at += 4 + size;
  }
  return fields;
}

/** O tipo de uma chave Pix pela forma dela. */
export function pixKeyTypeOf(key: string): PixKeyType {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return "EVP";
  if (key.includes("@")) return "EMAIL";
  if (key.startsWith("+")) return "PHONE";
  const digits = key.replace(/\D/g, "");
  return digits.length === 14 ? "CNPJ" : "CPF";
}

/**
 * A chave, o nome e a cidade de quem recebe, lidos de um código Pix (2026-12-18, a pedido: "Pix não envia certo
 * nativamente"): o código que o Mercado Pago devolve traz a chave aleatória da conta, e com ela o Pix sai no cartão de
 * pagamento do WhatsApp, que exige a chave. Nulo quando o código é dinâmico por endereço, sem chave.
 */
export function readPixCode(code: string): { key: string; keyType: PixKeyType; merchantName: string; merchantCity: string } | null {
  if (!isPixCode(code)) return null;
  const fields = readFields(code.slice(0, -4));
  const account = readFields(fields.get("26") ?? "");
  const key = account.get("01")?.trim();
  if (!key) return null;
  return { key, keyType: pixKeyTypeOf(key), merchantName: fields.get("59") ?? "", merchantCity: fields.get("60") ?? "" };
}
