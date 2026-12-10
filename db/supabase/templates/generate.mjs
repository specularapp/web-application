// Gera os modelos de e-mail de login do Supabase a partir do layout da casa (src/lib/email/layout.ts), para o
// login falar a mesma língua visual dos outros e-mails. Rodar com `node db/supabase/templates/generate.mjs`
// depois de mexer no layout ou nos textos daqui. As variáveis `{{ .X }}` são do Supabase e passam intactas.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { composeEmail } from "../../../src/lib/email/layout.ts";

const here = dirname(fileURLToPath(import.meta.url));
const assets = "https://app.specular.com.br";
const site = "{{ .SiteURL }}";
const confirm = (type, next = "") => `${site}/confirmar-email?token_hash={{ .TokenHash }}&type=${type}${next}`;
const email = "{{ .Email }}";
const bold = (value) => `<strong style="color:#1d1d1f;font-weight:600;">${value}</strong>`;
const linkNote = { type: "note", html: "O link vale por 1 hora e só pode ser usado uma vez. Se você não pediu, ignore este e-mail." };

const security = (file, subject, title, text, action) => ({
  file,
  subject,
  tone: "security",
  cards: [
    { badge: "Segurança da conta", blocks: [{ type: "title", text: title }, { type: "text", html: text }] },
    { blocks: [{ type: "subtitle", text: "Detalhes" }, { type: "details", rows: [["Conta", email]] }] },
    {
      blocks: [
        { type: "subtitle", text: "Não foi você?" },
        { type: "text", html: "Proteja sua conta agora: troque a senha e revise as formas de acesso." },
        { type: "button", label: action.label, url: action.url, fallback: false },
      ],
    },
  ],
  reason: "Você recebeu porque houve uma mudança de segurança na sua conta.",
});

const templates = [
  {
    file: "confirmation",
    subject: "Confirme seu e-mail na Specular",
    tone: "account",
    cards: [
      {
        badge: "Bem-vindo à Specular",
        blocks: [
          { type: "title", text: "Confirme seu e-mail" },
          { type: "text", html: `Falta um passo para ativar sua conta. Confirme que ${bold(email)} é o seu endereço.` },
          { type: "button", label: "Confirmar e-mail", url: confirm("signup") },
          linkNote,
        ],
      },
    ],
    reason: "Você recebeu porque este endereço foi usado para criar uma conta.",
  },
  {
    file: "invite",
    subject: "Você foi convidado para a Specular",
    tone: "invite",
    cards: [
      {
        badge: "Convite",
        blocks: [
          { type: "title", text: "Você foi convidado para a Specular" },
          { type: "text", html: `Crie seu acesso com o e-mail ${bold(email)} e comece a trabalhar com a sua equipe.` },
          { type: "button", label: "Aceitar o convite", url: confirm("invite") },
          linkNote,
        ],
      },
    ],
    reason: "Você recebeu porque alguém convidou este endereço para a Specular.",
  },
  {
    file: "magic-link",
    subject: "Seu link de acesso à Specular",
    tone: "account",
    cards: [
      {
        badge: "Acesso",
        blocks: [
          { type: "title", text: "Entre na Specular" },
          { type: "text", html: "Use o botão abaixo para entrar sem senha, neste aparelho." },
          { type: "button", label: "Entrar na Specular", url: confirm("magiclink") },
          linkNote,
        ],
      },
    ],
    reason: "Você recebeu porque alguém pediu um link de acesso para esta conta.",
  },
  {
    file: "recovery",
    subject: "Redefina sua senha da Specular",
    tone: "account",
    cards: [
      {
        badge: "Sua conta",
        blocks: [
          { type: "title", text: "Redefina sua senha" },
          { type: "text", html: "Recebemos um pedido para redefinir a senha da sua conta. Use o botão para criar uma nova." },
          { type: "button", label: "Criar nova senha", url: confirm("recovery", "&next=/redefinir-senha") },
          { type: "note", html: "O link vale por 1 hora e só pode ser usado uma vez. Se você não pediu, ignore este e-mail: sua senha continua a mesma." },
        ],
      },
    ],
    reason: "Você recebeu porque alguém pediu para redefinir a senha desta conta.",
  },
  {
    file: "email-change",
    subject: "Confirme a troca de e-mail na Specular",
    tone: "account",
    cards: [
      {
        badge: "Sua conta",
        blocks: [
          { type: "title", text: "Confirme a troca de e-mail" },
          { type: "text", html: "Para concluir a troca, confirme o novo endereço pelo botão abaixo." },
        ],
      },
      { blocks: [{ type: "subtitle", text: "A troca" }, { type: "details", rows: [["E-mail atual", email], ["Novo e-mail", "{{ .NewEmail }}"]] }] },
      { blocks: [{ type: "subtitle", text: "Confirme o novo endereço" }, { type: "button", label: "Confirmar novo e-mail", url: confirm("email_change") }, linkNote] },
    ],
    reason: "Você recebeu porque alguém pediu para trocar o e-mail desta conta.",
  },
  {
    file: "reauthentication",
    subject: "Seu código de confirmação da Specular",
    tone: "account",
    cards: [
      { badge: "Verificação", blocks: [{ type: "title", text: "Confirme que é você" }, { type: "text", html: "Use o código abaixo para confirmar a ação na sua conta. Ele vale por pouco tempo." }] },
      { blocks: [{ type: "code", value: "{{ .Token }}" }, { type: "note", html: "Nunca compartilhe este código. A Specular nunca pede códigos por telefone ou mensagem." }] },
    ],
    reason: "Você recebeu porque uma ação na sua conta pediu confirmação.",
  },
  security("security-password-changed", "Sua senha da Specular foi alterada", "Sua senha foi alterada", `A senha da conta ${bold(email)} acabou de ser trocada. Se foi você, está tudo certo.`, { label: "Redefinir minha senha", url: `${site}/recuperar-senha` }),
  security("security-email-changed", "O e-mail da sua conta na Specular foi alterado", "Seu e-mail foi alterado", `O e-mail de acesso da conta ${bold(email)} foi trocado. Se foi você, está tudo certo.`, { label: "Revisar a segurança", url: `${site}/configuracoes/seguranca` }),
  security("security-phone-changed", "O telefone da sua conta na Specular foi alterado", "Seu telefone foi alterado", `O telefone da conta ${bold(email)} foi trocado. Se foi você, está tudo certo.`, { label: "Revisar a segurança", url: `${site}/configuracoes/seguranca` }),
  security("security-mfa-added", "Novo fator de verificação na sua conta da Specular", "Novo fator de verificação", `Um novo fator de verificação em duas etapas foi adicionado à conta ${bold(email)}. Se foi você, está tudo certo.`, { label: "Revisar a segurança", url: `${site}/configuracoes/seguranca` }),
  security("security-mfa-removed", "Um fator de verificação foi removido da sua conta", "Fator de verificação removido", `Um fator de verificação em duas etapas foi removido da conta ${bold(email)}. Se foi você, está tudo certo.`, { label: "Revisar a segurança", url: `${site}/configuracoes/seguranca` }),
  security("security-identity-linked", "Nova forma de login na sua conta da Specular", "Nova forma de login", `Uma nova forma de entrar foi ligada à conta ${bold(email)}. Se foi você, está tudo certo.`, { label: "Revisar a segurança", url: `${site}/configuracoes/seguranca` }),
  security("security-identity-unlinked", "Uma forma de login foi removida da sua conta", "Forma de login removida", `Uma forma de entrar foi desligada da conta ${bold(email)}. Se foi você, está tudo certo.`, { label: "Revisar a segurança", url: `${site}/configuracoes/seguranca` }),
];

for (const template of templates) {
  const { html } = composeEmail({ ...template, preheader: template.subject, recipient: email }, assets);
  writeFileSync(join(here, `${template.file}.html`), html);
}
console.log(`${templates.length} modelos gerados`);
