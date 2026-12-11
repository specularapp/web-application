// A conta de teste do revisor da Meta (2026-12-11, a pedido, para a análise do app): e-mail já confirmado, senha
// forte, sem autenticador e sem o convite de cadastrar um (a marca `mfa_invite: false` no `app_metadata`, que o
// proxy lê), e uma equipe própria no plano Alliance ativo, para o revisor ver tudo sem esbarrar em limite.
//
// Roda com: npm run meta:reviewer
//
// Pode rodar de novo: a conta e a equipe são achadas pelo e-mail e pelo endereço, e a senha é trocada por uma nova.
// A senha nunca aparece na tela: vai para `.env.meta-reviewer` (ignorado pelo git, como todo `.env*`) e para a
// área de transferência, para colar direto nas instruções de teste da Meta.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const EMAIL = process.env.META_REVIEWER_EMAIL ?? "revisao.meta@specular.com.br";
const NAME = "Revisor da Meta";
const TEAM = { name: "Equipe de revisão da Meta", slug: "revisao-meta", kind: "agency" };
const FILE = ".env.meta-reviewer";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local.");
  process.exit(1);
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

/* Letras, números e um símbolo de cada, sem caracteres que confundem ao digitar (0 e O, 1 e l). */
function strongPassword() {
  const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(20);
  const body = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `${body.slice(0, 10)}-${body.slice(10)}!`;
}

async function findUser(email) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find((user) => user.email?.toLowerCase() === email);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function main() {
  const email = EMAIL.toLowerCase();
  const password = strongPassword();
  const attributes = { password, email_confirm: true, user_metadata: { full_name: NAME }, app_metadata: { mfa_invite: false } };

  let user = await findUser(email);
  if (user) {
    const { data, error } = await admin.auth.admin.updateUserById(user.id, attributes);
    if (error) throw error;
    user = data.user;
  } else {
    const { data, error } = await admin.auth.admin.createUser({ email, ...attributes });
    if (error) throw error;
    user = data.user;
  }

  /* Nenhum autenticador: um fator cadastrado pediria o código no login. */
  const { data: factors } = await admin.auth.admin.mfa.listFactors({ userId: user.id });
  for (const factor of factors?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: user.id, id: factor.id });

  /* A equipe: o gatilho da tabela põe a conta como dona e a deixa como equipe atual. */
  let { data: team } = await admin.from("organizations").select("id").eq("slug", TEAM.slug).maybeSingle();
  if (!team) {
    const { data, error } = await admin.from("organizations").insert({ ...TEAM, created_by: user.id }).select("id").single();
    if (error) throw error;
    team = data;
  }
  const { error: memberError } = await admin.from("organization_members").upsert({ organization_id: team.id, user_id: user.id, role: "owner" }, { onConflict: "organization_id,user_id" });
  if (memberError) throw memberError;
  await admin.from("profiles").update({ current_organization_id: team.id }).eq("id", user.id);

  /* O assistente de configuração da equipe já concluído: o revisor cai direto no painel, sem passos para atravessar. */
  await admin.from("organizations").update({ onboarding_completed_at: new Date().toISOString() }).eq("id", team.id).is("onboarding_completed_at", null);

  /* O plano Alliance ativo por um ano, sem Stripe: é conta de revisão, não cobrança. */
  const now = new Date();
  const end = new Date(now);
  end.setFullYear(end.getFullYear() + 1);
  const { error: planError } = await admin.from("organization_subscriptions").upsert(
    { organization_id: team.id, plan: "alliance", cycle: "yearly", status: "active", current_period_start: now.toISOString(), current_period_end: end.toISOString(), cancel_at_period_end: false },
    { onConflict: "organization_id" },
  );
  if (planError) throw planError;

  writeFileSync(FILE, `# Conta de teste do revisor da Meta. Não versionar.\nMETA_REVIEWER_EMAIL=${email}\nMETA_REVIEWER_PASSWORD=${password}\n`, { mode: 0o600 });
  let copied = false;
  try {
    execFileSync("pbcopy", { input: password });
    copied = true;
  } catch {
    copied = false;
  }

  console.log(`Conta pronta: ${email}`);
  console.log(`Equipe: ${TEAM.name}, plano Alliance ativo até ${end.toLocaleDateString("pt-BR")}`);
  console.log(`Senha guardada em ${FILE}${copied ? " e copiada para a área de transferência" : ""}.`);
}

main().catch((error) => {
  console.error("Não deu para preparar a conta de revisão:", error.message ?? error);
  process.exit(1);
});
