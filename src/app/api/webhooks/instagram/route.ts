import { instagramWebhookReceive, instagramWebhookVerify } from "@/features/channels/instagram-app";

/**
 * O webhook do app próprio do Instagram (2026-12-13). O GET é a verificação do painel da Meta, com o token
 * `META_INSTAGRAM_VERIFY_TOKEN`; o POST traz as mensagens, assinadas com `META_INSTAGRAM_APP_SECRET`. O webhook do
 * WhatsApp continua em `/api/webhooks/meta`, sem mudança.
 */
export const GET = instagramWebhookVerify;
export const POST = instagramWebhookReceive;
