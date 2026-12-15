import "server-only";
import { createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env, hasInstagramApp } from "@/lib/env";
import { siteConfig } from "@/lib/metadata";
import { getRedis } from "@/lib/redis/client";
import { facebookGraph, graph, instagramGraph, whatsappName, type ChannelKind, type GraphResult } from "./meta";

/*
 * A conexão de um canal pelo login da Meta (2026-12-07; refeita em 2026-12-09 para a análise da Meta). WhatsApp e
 * Messenger passam pelo Login do Facebook para empresas, cada um com a configuração criada no painel da Meta
 * (`config_id`). O WhatsApp, na tela, abre o cadastro incorporado com coexistência no popup do SDK, e o código vem por
 * action (`discoverWhatsAppSignup`); o retorno por URL segue para o aplicativo. O Instagram vai pelo login unificado
 * (com META_INSTAGRAM_CONFIG_ID) ou, sem ele, pelo login do Instagram antigo. O código é trocado aqui, no servidor, e o
 * token nunca passa pelo navegador.
 *
 * O `state` não é guardado: é a equipe, quem pediu, o canal, um acaso e o vencimento, assinados com uma chave derivada
 * do segredo da casa. Vale dez minutos e uma vez só (o acaso vai para o Redis na volta). Por ser autossuficiente, serve
 * à web e ao aplicativo, que abre o login num navegador sem a sessão da tela.
 */

const STATE_TTL_SECONDS = 600;

export type OAuthState = { organizationId: string; userId: string; channel: ChannelKind };

type SignedState = { o: string; u: string; c: ChannelKind; n: string; e: number };

const stateKey = () => Buffer.from(hkdfSync("sha256", env.share().SHARE_LINK_SECRET, "specular-meta-oauth", "oauth-state:v1", 32));

const sign = (payload: string) => createHmac("sha256", stateKey()).update(payload).digest("base64url");

export const oauthRedirectUri = () => `${siteConfig.url}/api/meta/conectar/retorno`;

/* Com o app próprio do Instagram (2026-12-13), o retorno do login tem endereço dele, cadastrado só naquele app. Sem
   ele (Instagram no app principal, ou o login antigo), vale o endereço de sempre. */
export const instagramRedirectUri = () => (hasInstagramApp() ? `${siteConfig.url}/api/instagram/conectar/retorno` : oauthRedirectUri());

export function createState(state: OAuthState) {
  const signed: SignedState = { o: state.organizationId, u: state.userId, c: state.channel, n: randomBytes(16).toString("base64url"), e: Math.floor(Date.now() / 1000) + STATE_TTL_SECONDS };
  const payload = Buffer.from(JSON.stringify(signed)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Abre o `state` que voltou: assinatura certa, dentro do prazo e ainda não usado. */
export async function consumeState(raw: string): Promise<OAuthState | null> {
  const [payload, signature] = raw.split(".");
  if (!payload || !signature || raw.length > 600) return null;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  let state: SignedState;
  try {
    state = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SignedState;
  } catch {
    return null;
  }
  if (!state.o || !state.u || !["whatsapp", "instagram", "messenger"].includes(state.c) || state.e < Date.now() / 1000) return null;

  /* Uma vez só. Sem Redis, segue como o resto da casa: o prazo de dez minutos e a assinatura continuam valendo. */
  try {
    const fresh = await getRedis().set(`meta-oauth:${state.n}`, "1", "EX", STATE_TTL_SECONDS, "NX");
    if (fresh !== "OK") return null;
  } catch {
    /* Redis fora do ar. */
  }
  return { organizationId: state.o, userId: state.u, channel: state.c };
}

/** O endereço do login da Meta para o canal, com o `state` assinado. */
export function authorizeUrl(channel: ChannelKind, state: string) {
  const config = env.metaLogin();
  if (channel === "instagram" && !config.META_INSTAGRAM_CONFIG_ID) {
    const params = new URLSearchParams({
      client_id: config.META_INSTAGRAM_APP_ID ?? "",
      redirect_uri: oauthRedirectUri(),
      response_type: "code",
      scope: "instagram_business_basic,instagram_business_manage_messages",
      state,
    });
    return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
  }
  const params = new URLSearchParams({
    client_id: (channel === "instagram" ? instagramApp().id : config.META_APP_ID) ?? "",
    redirect_uri: channel === "instagram" ? instagramRedirectUri() : oauthRedirectUri(),
    state,
    config_id: (channel === "whatsapp" ? config.META_WHATSAPP_CONFIG_ID : channel === "instagram" ? config.META_INSTAGRAM_CONFIG_ID : config.META_MESSENGER_CONFIG_ID) ?? "",
    response_type: "code",
    override_default_response_type: "true",
  });
  return `https://www.facebook.com/${config.META_GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
}

export type DiscoveredChannel = {
  externalId: string;
  accountId: string | null;
  displayName: string;
  token: string;
  tokenExpiresAt: string | null;
  pin: string | null;
  /** Quem autorizou na Meta (o `user_id` do `debug_token`): a exclusão de dados e a desautorização acham a conexão por ele. */
  metaUserId?: string | null;
  /** O portfólio do cliente: a desinstalação da integração chega por ele. */
  businessId?: string | null;
  /** `CLOUD_API` no WhatsApp; `UNIFIED_LOGIN` no Instagram conectado pelo login unificado. */
  platformType?: string | null;
  /** O número segue no app WhatsApp Business do celular e na Cloud API ao mesmo tempo. */
  coexistence?: boolean;
  contactsSyncedAt?: string | null;
};

type Discovery = { ok: true; channel: DiscoveredChannel } | { ok: false; error: string };

const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");
const expiresAt = (seconds: unknown) => (Number(seconds) > 0 ? new Date(Date.now() + Number(seconds) * 1000).toISOString() : null);
const why = (result: Extract<GraphResult, { ok: false }>, step: string) => `${step}: ${result.error}`;

const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const list = (value: unknown) => (Array.isArray(value) ? value.map(record) : []);
const isMetaId = (value: string) => /^[0-9]{5,30}$/.test(value);

/* O que a Meta diz do token: quem autorizou, o que foi compartilhado em cada permissão e quando vence (zero é nunca). */
type MetaApp = { id: string; secret: string };

/* O app da Meta de cada canal. O Instagram do login unificado pode morar no mesmo app do WhatsApp ou num app só
   dele: com META_INSTAGRAM_APP_ID e o segredo dele, vale o app próprio; sem, o app principal. */
const mainApp = (): MetaApp => ({ id: env.metaLogin().META_APP_ID ?? "", secret: env.metaLogin().META_APP_SECRET ?? "" });
export const instagramApp = (): MetaApp => {
  const config = env.metaLogin();
  return config.META_INSTAGRAM_APP_ID && config.META_INSTAGRAM_APP_SECRET ? { id: config.META_INSTAGRAM_APP_ID, secret: config.META_INSTAGRAM_APP_SECRET } : mainApp();
};

async function inspectToken(token: string, app: MetaApp = mainApp()) {
  const debug = await graph(facebookGraph(`debug_token?${new URLSearchParams({ input_token: token, access_token: `${app.id}|${app.secret}` }).toString()}`), { method: "GET" });
  if (!debug.ok) return debug;
  const data = record(debug.data.data);
  const scopes = list(data.granular_scopes);
  const targetsOf = (scope: string) => {
    const targets = scopes.find((entry) => entry.scope === scope)?.target_ids;
    return Array.isArray(targets) ? targets.map(text).filter(isMetaId) : [];
  };
  const expires = Number(data.expires_at);
  const granted = scopes.map((entry) => text(entry.scope)).filter(Boolean);
  return { ok: true as const, userId: isMetaId(text(data.user_id)) ? text(data.user_id) : null, targetsOf, granted, expiresAt: expires > 0 ? new Date(expires * 1000).toISOString() : null };
}

/** O código do Login do Facebook para empresas trocado pelo token, no servidor. */
async function exchangeFacebookCode(code: string, app: MetaApp = mainApp(), redirectUri = oauthRedirectUri()) {
  const params = new URLSearchParams({ client_id: app.id, client_secret: app.secret, redirect_uri: redirectUri, code });
  return graph(facebookGraph(`oauth/access_token?${params.toString()}`), { method: "GET" });
}

/*
 * WhatsApp: o token que volta é o do usuário do sistema da empresa do cliente (sem prazo, pela configuração). A conta
 * do WhatsApp Business compartilhada aparece no `debug_token`, nos alvos da permissão whatsapp_business_management; o
 * número vem dela. O app é inscrito na conta para o webhook receber, e o número é registrado na Cloud API quando ainda
 * não está, com um PIN de verificação em duas etapas que o servidor escolhe e guarda cifrado.
 */
async function discoverWhatsApp(code: string): Promise<Discovery> {
  const config = env.metaLogin();
  const exchanged = await exchangeFacebookCode(code);
  if (!exchanged.ok) return { ok: false, error: why(exchanged, "A Meta recusou o código do login") };
  const token = text(exchanged.data.access_token);
  if (!token) return { ok: false, error: "A Meta não devolveu o token do login." };

  const debug = await graph(facebookGraph(`debug_token?${new URLSearchParams({ input_token: token, access_token: `${config.META_APP_ID}|${config.META_APP_SECRET}` }).toString()}`), { method: "GET" });
  if (!debug.ok) return { ok: false, error: why(debug, "Não deu para ler o que foi compartilhado") };
  const scopes = Array.isArray((debug.data.data as { granular_scopes?: unknown } | undefined)?.granular_scopes)
    ? ((debug.data.data as { granular_scopes: { scope?: unknown; target_ids?: unknown }[] }).granular_scopes)
    : [];
  const targets = scopes.find((entry) => entry.scope === "whatsapp_business_management")?.target_ids;
  const wabaId = Array.isArray(targets) ? text(targets[0]) : "";
  if (!/^[0-9]{5,30}$/.test(wabaId)) return { ok: false, error: "Nenhuma conta do WhatsApp Business foi compartilhada no login. Refaça e escolha a conta e o número." };

  const numbers = await graph(facebookGraph(`${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,platform_type`), { method: "GET", token });
  if (!numbers.ok) return { ok: false, error: why(numbers, "Não deu para ler os números da conta") };
  const phone = Array.isArray(numbers.data.data) ? (numbers.data.data[0] as Record<string, unknown> | undefined) : undefined;
  const phoneNumberId = text(phone?.id);
  if (!phone || !/^[0-9]{5,30}$/.test(phoneNumberId)) return { ok: false, error: "A conta do WhatsApp Business não tem número. Adicione um número no cadastro e refaça." };

  const subscribed = await graph(facebookGraph(`${wabaId}/subscribed_apps`), { method: "POST", token });
  if (!subscribed.ok) return { ok: false, error: why(subscribed, "A Meta não inscreveu o app na conta do WhatsApp") };

  let pin: string | null = null;
  if (text(phone.platform_type) !== "CLOUD_API") {
    pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const registered = await graph(facebookGraph(`${phoneNumberId}/register`), { method: "POST", token, body: { messaging_product: "whatsapp", pin } });
    if (!registered.ok) return { ok: false, error: why(registered, "A Meta não registrou o número na Cloud API") };
  }

  const authorizer = text(record(debug.data.data).user_id);
  return { ok: true, channel: { externalId: phoneNumberId, accountId: wabaId, displayName: whatsappName(phone, phoneNumberId), token, tokenExpiresAt: expiresAt(exchanged.data.expires_in), pin, metaUserId: isMetaId(authorizer) ? authorizer : null, platformType: "CLOUD_API" } };
}

/*
 * Messenger: o token de usuário vira o de longa duração, e dele sai o token da página escolhida no login (que não vence
 * enquanto a pessoa não tirar a permissão). A página é inscrita no app para mensagens, entregas e leituras.
 */
async function discoverMessenger(code: string): Promise<Discovery> {
  const config = env.metaLogin();
  const exchanged = await exchangeFacebookCode(code);
  if (!exchanged.ok) return { ok: false, error: why(exchanged, "A Meta recusou o código do login") };
  const shortToken = text(exchanged.data.access_token);

  const longParams = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: config.META_APP_ID ?? "", client_secret: config.META_APP_SECRET ?? "", fb_exchange_token: shortToken });
  const long = await graph(facebookGraph(`oauth/access_token?${longParams.toString()}`), { method: "GET" });
  if (!long.ok) return { ok: false, error: why(long, "A Meta não deu o token de longa duração") };

  const pages = await graph(facebookGraph("me/accounts?fields=id,name,access_token,tasks&limit=25"), { method: "GET", token: text(long.data.access_token) });
  if (!pages.ok) return { ok: false, error: why(pages, "Não deu para ler as páginas") };
  const list = Array.isArray(pages.data.data) ? (pages.data.data as Record<string, unknown>[]) : [];
  const canMessage = (page: Record<string, unknown>) => !Array.isArray(page.tasks) || page.tasks.some((task) => task === "MESSAGING" || task === "MODERATE" || task === "MANAGE");
  const page = list.find((entry) => text(entry.access_token) && canMessage(entry));
  const pageId = text(page?.id);
  const pageToken = text(page?.access_token);
  if (!page || !/^[0-9]{5,30}$/.test(pageId) || !pageToken) return { ok: false, error: "Nenhuma página com permissão de mensagens foi escolhida no login." };

  const subscribed = await graph(facebookGraph(`${pageId}/subscribed_apps?subscribed_fields=messages,messaging_postbacks,message_deliveries,message_reads`), { method: "POST", token: pageToken });
  if (!subscribed.ok) return { ok: false, error: why(subscribed, "A Meta não inscreveu a página no app") };

  return { ok: true, channel: { externalId: pageId, accountId: null, displayName: text(page.name).slice(0, 120) || pageId, token: pageToken, tokenExpiresAt: null, pin: null } };
}

/*
 * Instagram: o código vira o token curto (uma hora) e ele vira o de longa duração (60 dias, renovado pelo envio, em
 * `service.ts`). O id da conta que casa com o webhook é o `user_id` de `/me`, não o `id`.
 */
async function discoverInstagram(code: string): Promise<Discovery> {
  const config = env.metaLogin();
  const exchanged = await graph("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    form: { client_id: config.META_INSTAGRAM_APP_ID ?? "", client_secret: config.META_INSTAGRAM_APP_SECRET ?? "", grant_type: "authorization_code", redirect_uri: oauthRedirectUri(), code: code.replace(/#_$/, "") },
  });
  if (!exchanged.ok) return { ok: false, error: why(exchanged, "O Instagram recusou o código do login") };
  const first = Array.isArray(exchanged.data.data) ? (exchanged.data.data[0] as Record<string, unknown> | undefined) : exchanged.data;
  const shortToken = text(first?.access_token);
  if (!shortToken) return { ok: false, error: "O Instagram não devolveu o token do login." };

  const longParams = new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: config.META_INSTAGRAM_APP_SECRET ?? "", access_token: shortToken });
  const long = await graph(`https://graph.instagram.com/access_token?${longParams.toString()}`, { method: "GET" });
  if (!long.ok) return { ok: false, error: why(long, "O Instagram não deu o token de longa duração") };
  const token = text(long.data.access_token);

  const me = await graph(instagramGraph("me?fields=user_id,username"), { method: "GET", token });
  if (!me.ok) return { ok: false, error: why(me, "Não deu para ler a conta do Instagram") };
  const accountId = text(me.data.user_id);
  if (!/^[0-9]{5,30}$/.test(accountId)) return { ok: false, error: "O Instagram não informou a conta profissional." };

  const subscribed = await graph(instagramGraph("me/subscribed_apps?subscribed_fields=messages,messaging_seen"), { method: "POST", token });
  if (!subscribed.ok) console.error("inscrição do Instagram no webhook falhou:", subscribed.error);

  return { ok: true, channel: { externalId: accountId, accountId: null, displayName: me.data.username ? `@${text(me.data.username)}` : accountId, token, tokenExpiresAt: expiresAt(long.data.expires_in), pin: null } };
}

/* ---------- WhatsApp: cadastro incorporado com coexistência (2026-12-09) ---------- */

/** O que o evento `WA_EMBEDDED_SIGNUP` mandou para a tela. São dicas: o servidor confere tudo no token. */
export type SignupHint = { wabaId?: string; phoneNumberId?: string; businessId?: string };

/*
 * O cadastro incorporado roda no popup do SDK da Meta, então o código volta para a tela e vem para cá por uma action,
 * sem `redirect_uri` na troca. O código vale cinco minutos. A ordem é a da Meta: trocar o código, inscrever o app na
 * conta do WhatsApp Business, conferir o número (`is_on_biz_app` e `platform_type`) e, se ele segue no app do celular
 * (coexistência), pedir os contatos; o histórico sai alguns segundos depois, em `requestWhatsAppHistory`. Na
 * coexistência o número já está registrado: chamar `register` derrubaria o app do celular. Número novo, fora do app,
 * segue o caminho de sempre e é registrado na Cloud API com o PIN que o servidor escolhe.
 */
export async function discoverWhatsAppSignup(code: string, hint: SignupHint): Promise<Discovery> {
  const config = env.metaLogin();
  const params = new URLSearchParams({ client_id: config.META_APP_ID ?? "", client_secret: config.META_APP_SECRET ?? "", code });
  const exchanged = await graph(facebookGraph(`oauth/access_token?${params.toString()}`), { method: "GET" });
  if (!exchanged.ok) return { ok: false, error: why(exchanged, "A Meta recusou o código do cadastro (ele vale cinco minutos)") };
  const token = text(exchanged.data.access_token);
  if (!token) return { ok: false, error: "A Meta não devolveu o token do cadastro." };

  const inspected = await inspectToken(token);
  if (!inspected.ok) return { ok: false, error: why(inspected, "Não deu para ler o que foi compartilhado") };
  const shared = inspected.targetsOf("whatsapp_business_management");
  const wabaId = hint.wabaId && isMetaId(hint.wabaId) && (shared.length === 0 || shared.includes(hint.wabaId)) ? hint.wabaId : (shared[0] ?? "");
  if (!isMetaId(wabaId)) return { ok: false, error: "Nenhuma conta do WhatsApp Business foi compartilhada no cadastro. Refaça e escolha a conta e o número." };

  const numbers = await graph(facebookGraph(`${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,platform_type`), { method: "GET", token });
  if (!numbers.ok) return { ok: false, error: why(numbers, "Não deu para ler os números da conta") };
  const phones = list(numbers.data.data);
  const phone = phones.find((entry) => hint.phoneNumberId && text(entry.id) === hint.phoneNumberId) ?? phones[0];
  const phoneNumberId = text(phone?.id);
  if (!phone || !isMetaId(phoneNumberId)) return { ok: false, error: "A conta do WhatsApp Business não tem número. Adicione um número no cadastro e refaça." };

  const subscribed = await graph(facebookGraph(`${wabaId}/subscribed_apps`), { method: "POST", token });
  if (!subscribed.ok) return { ok: false, error: why(subscribed, "A Meta não inscreveu o app na conta do WhatsApp") };

  const status = await graph(facebookGraph(`${phoneNumberId}?fields=is_on_biz_app,platform_type`), { method: "GET", token });
  if (!status.ok) return { ok: false, error: why(status, "Não deu para conferir o número") };
  const onBusinessApp = status.data.is_on_biz_app === true;
  const platformType = text(status.data.platform_type) || text(phone.platform_type) || null;

  let pin: string | null = null;
  let contactsSyncedAt: string | null = null;
  if (onBusinessApp) {
    if (platformType !== "CLOUD_API") return { ok: false, error: "O número ainda está terminando a ligação com a Cloud API. Espere alguns minutos e conecte de novo." };
    /* Uma chamada só, dentro de 24 horas do cadastro: se falhar aqui, o número funciona, só sem os contatos do celular. */
    const synced = await graph(facebookGraph(`${phoneNumberId}/smb_app_data`), { method: "POST", token, body: { messaging_product: "whatsapp", sync_type: "smb_app_state_sync" } });
    if (synced.ok) contactsSyncedAt = new Date().toISOString();
    else console.error("contatos da coexistência não sincronizaram:", synced.error);
  } else if (platformType !== "CLOUD_API") {
    pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
    const registered = await graph(facebookGraph(`${phoneNumberId}/register`), { method: "POST", token, body: { messaging_product: "whatsapp", pin } });
    if (!registered.ok) return { ok: false, error: why(registered, "A Meta não registrou o número na Cloud API") };
  }

  const owner = await graph(facebookGraph(`${wabaId}?fields=owner_business_info`), { method: "GET", token });
  const ownerId = owner.ok ? text(record(owner.data.owner_business_info).id) : "";
  const businessId = isMetaId(ownerId) ? ownerId : hint.businessId && isMetaId(hint.businessId) ? hint.businessId : null;

  return {
    ok: true,
    channel: {
      externalId: phoneNumberId,
      accountId: wabaId,
      displayName: whatsappName(phone, phoneNumberId),
      token,
      tokenExpiresAt: expiresAt(exchanged.data.expires_in) ?? inspected.expiresAt,
      pin,
      metaUserId: inspected.userId,
      businessId,
      platformType,
      coexistence: onBusinessApp,
      contactsSyncedAt,
    },
  };
}

/** O histórico de até 180 dias do app do celular, pedido uma vez, alguns segundos depois dos contatos. Chega pelo webhook `history`. */
export async function requestWhatsAppHistory(phoneNumberId: string, token: string) {
  const result = await graph(facebookGraph(`${phoneNumberId}/smb_app_data`), { method: "POST", token, body: { messaging_product: "whatsapp", sync_type: "history" } });
  if (!result.ok) console.error("histórico da coexistência não foi pedido:", result.error);
  return result.ok;
}

/* ---------- Instagram: login unificado (2026-12-09) ---------- */

export const INSTAGRAM_FIELDS = "messages,messaging_postbacks,message_reactions,messaging_seen,messaging_referral";

/* Os campos públicos da conta (2026-12-13): comentário em publicação, comentário em live e menção. Dependem de a
   configuração do login ter `instagram_manage_comments`. */
export const INSTAGRAM_PUBLIC_FIELDS = "comments,live_comments,mentions";

/*
 * O Instagram pelo login unificado: o Login do Facebook para empresas, com a configuração do Instagram, deixa entrar
 * com o Instagram ou com o Facebook e não exige página. O token é de usuário do sistema da empresa do cliente (sem troca
 * por longa duração: o prazo vem da configuração) e tudo roda em `graph.facebook.com`. As contas vêm de
 * `me/assigned_instagram_accounts`; a primeira é a da equipe (uma por equipe), inscrita no webhook com todos os campos
 * de mensagem. Falha na inscrição é erro: conectado sem webhook, nada chegaria.
 */
async function discoverInstagramUnified(code: string): Promise<Discovery> {
  const app = instagramApp();
  /* O endereço da troca tem de ser o mesmo do pedido de login. */
  const exchanged = await exchangeFacebookCode(code, app, instagramRedirectUri());
  if (!exchanged.ok) return { ok: false, error: why(exchanged, "A Meta recusou o código do login") };
  const token = text(exchanged.data.access_token);
  if (!token) return { ok: false, error: "A Meta não devolveu o token do login." };

  const inspected = await inspectToken(token, app);
  if (!inspected.ok) return { ok: false, error: why(inspected, "Não deu para ler o que foi compartilhado") };

  const accounts = await graph(facebookGraph("me/assigned_instagram_accounts?fields=id,username"), { method: "GET", token });
  if (!accounts.ok) return { ok: false, error: why(accounts, "Não deu para ler as contas do Instagram") };
  const account = list(accounts.data.data).find((entry) => isMetaId(text(entry.id)));
  const accountId = text(account?.id);
  if (!account || !accountId) return { ok: false, error: "Nenhuma conta profissional do Instagram foi compartilhada no login. Refaça e escolha a conta." };

  /* Primeiro com tudo (mensagens, comentários, lives e menções). Se a Meta recusar, por a configuração não ter a
     permissão de comentários, vale só a de mensagens: sem ela, sim, a conexão não serve. */
  const everything = await graph(facebookGraph(`${accountId}/subscribed_apps?subscribed_fields=${INSTAGRAM_FIELDS},${INSTAGRAM_PUBLIC_FIELDS}`), { method: "POST", token });
  if (!everything.ok) {
    console.error("inscrição dos comentários do Instagram falhou:", everything.error);
    const subscribed = await graph(facebookGraph(`${accountId}/subscribed_apps?subscribed_fields=${INSTAGRAM_FIELDS}`), { method: "POST", token });
    if (!subscribed.ok) return { ok: false, error: why(subscribed, "A Meta não inscreveu a conta do Instagram no app") };
  }

  /* O que a Meta concedeu e o que ficou inscrito, só os nomes (2026-12-15, na homologação: comentários chegavam e
     DMs não). Sem a permissão de mensagens no login, a inscrição passa e as DMs nunca vêm. */
  const fields = await graph(facebookGraph(`${accountId}/subscribed_apps`), { method: "GET", token });
  console.info("Instagram conectado:", JSON.stringify({ conta: accountId, permissoes: inspected.granted, inscricao: fields.ok ? fields.data : fields.error }));

  const me = await graph(facebookGraph("me?fields=client_business_id"), { method: "GET", token });
  const business = me.ok ? text(me.data.client_business_id) : "";

  return {
    ok: true,
    channel: {
      externalId: accountId,
      accountId: null,
      displayName: account.username ? `@${text(account.username)}` : accountId,
      token,
      tokenExpiresAt: expiresAt(exchanged.data.expires_in) ?? inspected.expiresAt,
      pin: null,
      metaUserId: inspected.userId,
      businessId: isMetaId(business) ? business : null,
      platformType: "UNIFIED_LOGIN",
    },
  };
}

export function discoverChannel(channel: ChannelKind, code: string): Promise<Discovery> {
  if (channel === "whatsapp") return discoverWhatsApp(code);
  if (channel === "messenger") return discoverMessenger(code);
  return env.metaLogin().META_INSTAGRAM_CONFIG_ID ? discoverInstagramUnified(code) : discoverInstagram(code);
}

/** Renova o token do Instagram (precisa ter ao menos 24 horas e não ter vencido): mais 60 dias. */
export async function refreshInstagramToken(token: string): Promise<{ token: string; expiresAt: string | null } | null> {
  const params = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const result = await graph(`https://graph.instagram.com/refresh_access_token?${params.toString()}`, { method: "GET" });
  if (!result.ok || !text(result.data.access_token)) return null;
  return { token: text(result.data.access_token), expiresAt: expiresAt(result.data.expires_in) };
}
