import type { SiteLocale } from "../locales";

type TrustCard = { title: string; text: string };

type TrustText = {
  title: string;
  text: string;
  cards: { teams: TrustCard; roles: TrustCard; mfa: TrustCard; links: TrustCard; secrets: TrustCard };
  deletion: TrustCard & { steps: { name: string; note: string }[] };
  legal: { label: string; privacy: string; terms: string; deletion: string };
  extras: { title: string; items: string[] };
  /* O que aparece escrito dentro dos desenhos. Nomes de pessoa e de equipe são os mesmos em todo idioma. */
  art: { rows: string[]; roles: string[]; code: string; verified: string; active: string; revoked: string; encrypted: string };
};

/**
 * O texto da seção "Seus dados, do seu jeito". Cada frase tem lastro no código, e é só isso que ela diz:
 *
 * - equipes: RLS com `is_member` em toda tabela (`db/migrations`, `src/docs/security.md`);
 * - papéis: `member_role` (dono, administrador, membro); convite, configurações e plano pedem dono ou
 *   administrador (`create_invite`, política de `organizations`, `can_manage_billing`), e excluir a equipe, o dono;
 * - duas etapas: TOTP de seis dígitos, opcional (`features/auth/components/mfa-*.tsx`);
 * - links: token de 64 caracteres hexadecimais, só o resumo no banco (`lib/security/share-token.ts`); a troca do
 *   link exposta na interface é a do orçamento (`rotateQuoteToken`), e por isso o texto fala só dele;
 * - canais: tokens da Meta cifrados (`features/channels/crypto.ts`) e apagados ao desconectar;
 * - exclusão: os prazos são os da página `/exclusao-de-dados`;
 * - o pé: HSTS e `X-Frame-Options` em `next.config.ts`, e os campos de cartão da assinatura, que são do
 *   processador de pagamento.
 *
 * Nada de selo, certificação ou superlativo: não há nenhum para mostrar.
 */
export const trustCopy: Record<SiteLocale, TrustText> = {
  pt: {
    title: "Seus dados, do seu jeito",
    text: "Clientes, contratos e finanças são assunto sério. Aqui está, sem enfeite, o que o Specular faz hoje para proteger o que é seu.",
    cards: {
      teams: { title: "Cada equipe vê só o que é dela", text: "A separação é feita no próprio banco de dados, registro por registro, e não só na tela. Trocar o endereço de uma página não abre o dado de outra equipe." },
      roles: { title: "Papéis e permissões", text: "Dono, administrador e membro. Convidar pessoas, mudar as configurações da equipe e cuidar do plano fica com dono e administrador. Excluir a equipe, só com o dono." },
      mfa: { title: "Verificação em duas etapas", text: "Ligue um aplicativo autenticador à conta e a entrada passa a pedir um código de seis dígitos." },
      links: { title: "Um link longo para cada documento", text: "Orçamento, contrato e cobrança chegam ao cliente por um endereço de 64 caracteres, sem nada legível dentro. O banco guarda só o resumo dele, nunca o endereço." },
      secrets: { title: "Acesso aos canais cifrado", text: "Os tokens de acesso do WhatsApp e do Instagram ficam cifrados no banco. Ao desconectar o canal, o token é apagado na hora." },
    },
    deletion: {
      title: "Você pode pedir a exclusão dos dados",
      text: "Escreva a partir do e-mail da conta. Confirmamos o pedido em até 15 dias e concluímos a exclusão em até 30. Fica guardado só o que a lei manda manter.",
      steps: [
        { name: "Pedido", note: "Pelo e-mail da conta" },
        { name: "Confirmação", note: "Em até 15 dias" },
        { name: "Exclusão", note: "Em até 30 dias" },
      ],
    },
    legal: { label: "Leia por inteiro", privacy: "Privacidade", terms: "Termos de uso", deletion: "Exclusão de dados" },
    extras: {
      title: "Também vale saber",
      items: [
        "A conexão com o sistema é sempre cifrada, por HTTPS.",
        "O sistema não abre embutido dentro de outros sites.",
        "Os dados do cartão da assinatura ficam com o processador de pagamento e não passam pelos nossos servidores.",
      ],
    },
    art: { rows: ["Clientes", "Orçamentos", "Financeiro"], roles: ["Dono", "Administrador", "Membro"], code: "Código do autenticador", verified: "Verificado", active: "Ativo", revoked: "Revogado", encrypted: "Cifrado" },
  },
  en: {
    title: "Your data, your way",
    text: "Clients, contracts and finances are serious matters. Here, plainly, is what Specular does today to protect what is yours.",
    cards: {
      teams: { title: "Each team sees only its own", text: "The separation is enforced in the database itself, record by record, and not just on screen. Changing a page address does not open another team's data." },
      roles: { title: "Roles and permissions", text: "Owner, admin and member. Inviting people, changing team settings and managing the plan are for owners and admins. Deleting the team is for the owner alone." },
      mfa: { title: "Two-step verification", text: "Link an authenticator app to your account and signing in starts asking for a six-digit code." },
      links: { title: "One long link for each document", text: "Quotes, contracts and invoices reach the client through a 64-character address with nothing readable in it. The database stores only its hash, never the address." },
      secrets: { title: "Encrypted channel access", text: "WhatsApp and Instagram access tokens are stored encrypted in the database. When you disconnect a channel, its token is erased right away." },
    },
    deletion: {
      title: "You can ask for your data to be deleted",
      text: "Write from the account email. We confirm the request within 15 days and complete the deletion within 30. Only what the law requires us to keep stays.",
      steps: [
        { name: "Request", note: "From the account email" },
        { name: "Confirmation", note: "Within 15 days" },
        { name: "Deletion", note: "Within 30 days" },
      ],
    },
    legal: { label: "Read in full", privacy: "Privacy", terms: "Terms of use", deletion: "Data deletion" },
    extras: {
      title: "Also worth knowing",
      items: [
        "The connection to the system is always encrypted, over HTTPS.",
        "The system does not open embedded inside other websites.",
        "Subscription card details stay with the payment processor and never pass through our servers.",
      ],
    },
    art: { rows: ["Clients", "Quotes", "Finance"], roles: ["Owner", "Admin", "Member"], code: "Authenticator code", verified: "Verified", active: "Active", revoked: "Revoked", encrypted: "Encrypted" },
  },
  es: {
    title: "Tus datos, a tu manera",
    text: "Clientes, contratos y finanzas son asunto serio. Aquí está, sin adornos, lo que Specular hace hoy para proteger lo que es tuyo.",
    cards: {
      teams: { title: "Cada equipo ve solo lo suyo", text: "La separación se hace en la propia base de datos, registro por registro, y no solo en la pantalla. Cambiar la dirección de una página no abre el dato de otro equipo." },
      roles: { title: "Roles y permisos", text: "Dueño, administrador y miembro. Invitar personas, cambiar la configuración del equipo y gestionar el plan queda para dueño y administrador. Eliminar el equipo, solo para el dueño." },
      mfa: { title: "Verificación en dos pasos", text: "Vincula una aplicación de autenticación a la cuenta y el acceso pasa a pedir un código de seis dígitos." },
      links: { title: "Un enlace largo para cada documento", text: "El presupuesto, el contrato y el cobro llegan al cliente por una dirección de 64 caracteres, sin nada legible dentro. La base guarda solo su resumen, nunca la dirección." },
      secrets: { title: "Acceso a los canales cifrado", text: "Los tokens de acceso de WhatsApp e Instagram se guardan cifrados en la base. Al desconectar el canal, el token se borra al instante." },
    },
    deletion: {
      title: "Puedes pedir la eliminación de los datos",
      text: "Escribe desde el correo de la cuenta. Confirmamos la solicitud en hasta 15 días y completamos la eliminación en hasta 30. Solo se conserva lo que la ley obliga a mantener.",
      steps: [
        { name: "Solicitud", note: "Desde el correo de la cuenta" },
        { name: "Confirmación", note: "En hasta 15 días" },
        { name: "Eliminación", note: "En hasta 30 días" },
      ],
    },
    legal: { label: "Léelo completo", privacy: "Privacidad", terms: "Términos de uso", deletion: "Eliminación de datos" },
    extras: {
      title: "También conviene saber",
      items: [
        "La conexión con el sistema siempre va cifrada, por HTTPS.",
        "El sistema no se abre incrustado dentro de otros sitios.",
        "Los datos de la tarjeta de la suscripción quedan con el procesador de pagos y no pasan por nuestros servidores.",
      ],
    },
    art: { rows: ["Clientes", "Presupuestos", "Finanzas"], roles: ["Dueño", "Administrador", "Miembro"], code: "Código del autenticador", verified: "Verificado", active: "Activo", revoked: "Revocado", encrypted: "Cifrado" },
  },
};
