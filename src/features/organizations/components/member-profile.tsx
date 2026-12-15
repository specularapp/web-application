import type { Icon } from "@/components/ui/icon";
import {
  BriefcaseIcon,
  CalendarBlankIcon,
  CrownIcon,
  EnvelopeSimpleIcon,
  FolderOpenIcon,
  MapPinIcon,
  PhoneIcon,
  ListChecksIcon,
  ShieldCheckIcon,
  StarIcon,
  UserIcon,
  WhatsappLogoIcon,
} from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { Route } from "next";
import { avatarHue } from "@/components/ui/avatar";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import {
  PROFILE_RECENT,
  Profile,
  ProfileEvent,
  ProfileEvents,
  ProfileFact,
  ProfileFacts,
  ProfileList,
  ProfileProgress,
  ProfileRow,
  ProfileRule,
  ProfileSection,
  ProfileTags,
  type ProfileAction,
} from "@/components/ui/profile";
import { TextLink } from "@/components/ui/link";
import { Text } from "@/components/ui/text";
import { applyPattern } from "@/lib/masks";
import { CopyFact } from "@/features/settings/components/profile-header";
import { SkillMedia } from "@/features/settings/components/skill-media";
import { networkOf } from "@/features/settings/links";
import { compactMoney } from "@/lib/utils/format";
import { memberProjectStatuses } from "../constants";
import type { TeamMember, TeamMemberAccess } from "../summary";
import styles from "./member-profile.module.css";

export type MemberProfileProps = { member: TeamMember };

const accessMeta: Record<TeamMemberAccess, { label: string; tone: BadgeTone; icon: Icon }> = {
  owner: { label: "Proprietário", tone: "yellow", icon: CrownIcon },
  admin: { label: "Administrador", tone: "info", icon: ShieldCheckIcon },
  member: { label: "Membro", tone: "neutral", icon: UserIcon },
  tasks: { label: "Só tarefas", tone: "teal", icon: ListChecksIcon },
};

const points = new Intl.NumberFormat("pt-BR");
const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMM. 'de' yyyy", { locale: ptBR });
const shortStamp = (iso: string) => format(parseISO(iso), "d MMM., HH:mm", { locale: ptBR });

// O perfil de quem é da equipe no padrão da página de conta (2026-12-14, a pedido: "precisa refletir a capa da conta,
// info e tudo mais"): a capa e a foto redonda com o fio que a pessoa pôs na conta, a função como subtítulo, cidade,
// e-mail e telefone só como ícone que copia, o sobre, as habilidades com a logo, os links e o contato. Antes, sobre o
// mesmo cartão de perfil do cliente: o papel de acesso e a
// situação em etiquetas, os pontos de gamificação, o que a pessoa produziu em números, os botões de
// contato e as seções de apresentação, contato, habilidades e, cada uma depois de um fio, os projetos
// em que está e a atividade recente. A função abre a seção de contato, e não o topo (pedido de
// 2026-09-08): lá em cima ela dividia a linha com o e-mail, que a própria seção de contato já mostra,
// então o topo repetia o que vinha logo abaixo. Sem diretiva de cliente: é estático, e o bloco da
// equipe, que é cliente, o renderiza dentro da janela.
export function MemberProfile({ member }: MemberProfileProps) {
  const access = accessMeta[member.access];
  const pending = member.status === "pending";
  const phone = member.phone ? applyPattern("phone", member.phone) : null;
  const links = member.links ?? [];
  const actions: ProfileAction[] = [
    ...(member.phone
      ? [{ label: "WhatsApp", icon: WhatsappLogoIcon, href: `https://wa.me/55${member.phone}`, primary: true, background: "var(--color-whatsapp)", foreground: "var(--color-on-whatsapp)", external: true }]
      : []),
    { label: "E-mail", icon: EnvelopeSimpleIcon, href: `mailto:${member.email}` },
    ...(member.phone ? [{ label: "Ligar", icon: PhoneIcon, href: `tel:+55${member.phone}` }] : []),
  ];

  return (
    <Profile
      hue={avatarHue(member.name)}
      cover={member.coverUrl}
      avatar={{ name: member.name, src: member.avatarUrl ?? undefined }}
      photoShape="circle"
      photoBorder
      title={member.name}
      subtitle={member.headline ?? undefined}
      subtitleTone="muted"
      badges={
        <>
          <Badge tone={access.tone} size="sm" icon={<access.icon />}>
            {access.label}
          </Badge>
          {pending ? (
            <Badge tone="warning" size="sm">
              Convite pendente
            </Badge>
          ) : (
            <Badge tone="success" size="sm">
              Ativo
            </Badge>
          )}
          {/* Os dados só como ícone, que copiam no clique, como no topo da página de conta. */}
          <CopyFact icon={MapPinIcon} label="Cidade" value={member.city ?? ""} />
          <CopyFact icon={EnvelopeSimpleIcon} label="E-mail" value={member.email} />
          <CopyFact icon={PhoneIcon} label="Telefone" value={phone ?? ""} />
        </>
      }
      menu={
        member.points > 0 && (
          <Badge tone="neutral" size="md" icon={<StarIcon weight="fill" />}>
            {points.format(member.points)} pontos
          </Badge>
        )
      }
      stats={[
        { label: "Entregues", value: String(member.metrics.deliveredProjects) },
        { label: "Faturamento", value: compactMoney(member.metrics.revenue) },
        { label: "Em andamento", value: String(member.metrics.activeProjects) },
        { label: "Tarefas abertas", value: String(member.metrics.openTasks) },
      ]}
      actions={actions}
    >
      {pending && (
        <Text variant="callout" tone="secondary">
          O convite foi enviado e ainda não foi aceito. Quando a pessoa entrar, o perfil ganha os números e a atividade.
        </Text>
      )}

      {member.bio && (
        <ProfileSection title="Sobre">
          <Text variant="callout" tone="secondary">
            {member.bio}
          </Text>
        </ProfileSection>
      )}

      {member.skills.length > 0 && (
        <ProfileSection title="Habilidades">
          <ProfileTags>
            {member.skills.map((skill) => (
              <Badge key={skill} size="sm" icon={<SkillMedia name={skill} />}>
                {skill}
              </Badge>
            ))}
          </ProfileTags>
        </ProfileSection>
      )}

      {links.length > 0 && (
        <ProfileSection title="Links">
          <ul className={styles.links}>
            {links.map((link) => {
              const network = networkOf(link.url);
              return (
                <li key={link.url}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer" className={styles.link}>
                    {network.logo ? <BrandIcon name={network.logo} color={!network.mono} className={styles.logo} /> : <network.icon aria-hidden="true" className={styles.logo} />}
                    {link.label.trim() || network.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </ProfileSection>
      )}

      <ProfileSection title="Contato">
        <ProfileFacts>
          <ProfileFact icon={BriefcaseIcon} label="Função">
            <Text as="span" variant="subheadline" weight="medium" tone={member.headline ? undefined : "tertiary"}>
              {member.headline ?? "Não informada"}
            </Text>
          </ProfileFact>
          <ProfileFact icon={EnvelopeSimpleIcon} label="E-mail">
            <Text as="span" variant="subheadline" weight="medium" truncate>
              {member.email}
            </Text>
          </ProfileFact>
          <ProfileFact icon={PhoneIcon} label="Telefone">
            <Text as="span" variant="subheadline" weight="medium" numeric>
              {phone ?? "Não informado"}
            </Text>
          </ProfileFact>
          {member.city && (
            <ProfileFact icon={MapPinIcon} label="Cidade">
              <Text as="span" variant="subheadline" weight="medium">
                {member.city}
              </Text>
            </ProfileFact>
          )}
          <ProfileFact icon={CalendarBlankIcon} label={pending ? "Convidado em" : "Na equipe desde"}>
            <Text as="span" variant="subheadline" weight="medium">
              {longDate(member.joinedAt)}
            </Text>
          </ProfileFact>
        </ProfileFacts>
      </ProfileSection>

      {!pending && (
        <>
          <ProfileRule />
          <ProfileSection
            title="Projetos"
            aside={
              member.projects.length > PROFILE_RECENT && (
                <Text as="span" variant="footnote">
                  <TextLink href="/projetos">Ver todos</TextLink>
                </Text>
              )
            }
          >
          {member.projects.length === 0 ? (
            <Text variant="footnote" tone="secondary">
              Nenhum projeto no momento
            </Text>
          ) : (
            <ProfileList>
              {member.projects.slice(0, PROFILE_RECENT).map((project) => {
                const status = memberProjectStatuses[project.status];
                return (
                  <ProfileRow
                    key={project.id}
                    href={`/projetos/${project.id}` as Route}
                    icon={FolderOpenIcon}
                    title={project.name}
                    caption={<ProfileProgress value={project.progress} done={project.status === "done"} />}
                    end={
                      <Badge tone={status.tone} size="sm">
                        {status.label}
                      </Badge>
                    }
                  />
                );
              })}
            </ProfileList>
          )}
          </ProfileSection>
        </>
      )}

      {member.activity.length > 0 && (
        <>
          <ProfileRule />
          <ProfileSection title="Atividade recente">
            <ProfileEvents>
              {member.activity.map((event) => (
                <ProfileEvent
                  key={event.id}
                  avatar={{ name: member.name, src: member.avatarUrl ?? undefined }}
                  actor={member.name.split(" ")[0]}
                  action={event.action}
                  stamp={shortStamp(event.at)}
                />
              ))}
            </ProfileEvents>
          </ProfileSection>
        </>
      )}
    </Profile>
  );
}
