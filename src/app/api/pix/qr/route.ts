/**
 * O QR Code de um Pix copia e cola, em PNG (2026-12-14, a pedido: "quando envio Pix, precisa enviar o QR junto"). A Meta
 * busca a imagem por este endereço para mandar ao contato, então é pública; só desenha código Pix válido (o CRC16
 * confere), e o código é o mesmo que vai escrito na mensagem.
 */
import QRCode from "qrcode";
import { isPixCode } from "@/lib/pix";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("c") ?? "";
  if (!isPixCode(code)) return new Response("Código Pix inválido", { status: 400 });
  const png = await QRCode.toBuffer(code, { type: "png", margin: 2, width: 720, errorCorrectionLevel: "M" });
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable", "Content-Disposition": 'inline; filename="qr-code-pix.png"' },
  });
}
