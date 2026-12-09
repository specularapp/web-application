import {
  CalendarBlankIcon,
  CoinsIcon,
  EnvelopeSimpleIcon,
  GaugeIcon,
  FolderOpenIcon,
  GlobeIcon,
  IdentificationCardIcon,
  MapPinIcon,
  PhoneIcon,
  ReceiptIcon,
  ShoppingCartIcon,
  WalletIcon,
  WarningCircleIcon,
} from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import type { Route } from "next";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { TextLink } from "@/components/ui/link";
import { PROFILE_RECENT, ProfileFact, ProfileFacts, ProfileList, ProfileProgress, ProfileRow, ProfileSection, ProfileTags } from "@/components/ui/profile";
import { Text } from "@/components/ui/text";
import { quoteStatuses } from "@/features/quotes/labels";
import { applyPattern } from "@/lib/masks";
import { formatMoney } from "@/lib/utils/format";
import { siteLabel } from "@/lib/utils/site";
import { formatTaxId } from "@/lib/utils/tax-id";
import type { Client, ClientProjectStatus } from "../summary";
import styles from "./client-sections.module.css";
import { ProjectMark } from "@/features/projects/components/project-mark";

export type ClientSectionsProps = { client: Client };

const projectStatuses: Record<ClientProjectStatus, { label: string; tone: BadgeTone }> = {
  ongoing: { label: "Em andamento", tone: "accent" },
  done: { label: "Concluído", tone: "success" },
  paused: { label: "Pausado", tone: "warning" },
};

/* Links que saem da aplicação abrem em outra aba; o botão passa os atributos ao `a` quando tem `href`. */
const external = { target: "_blank", rel: "noreferrer" };

const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMM. 'de' yyyy", { locale: ptBR });
const shortDate = (iso: string) => format(parseISO(iso), "d MMM. yyyy", { locale: ptBR });

// O miolo da ficha do cliente: sobre, contato, etiquetas, orçamentos vinculados e projetos. Vive num
// componente só porque duas telas mostram a mesma coisa com molduras diferentes: o cartão de perfil que
// o painel abre e a gaveta lateral da listagem. Server Component, sem estado: quem tem moldura é quem
// chama.
export function ClientSections({ client }: ClientSectionsProps) {
  const phone = client.phone ? applyPattern("phone", client.phone) : null;
  const supplier = client.kind === "supplier";
  const hasSupplierRole = client.kind !== "customer";

  return (
    <>
      {client.about && (
        <ProfileSection title="Sobre">
          <Text variant="callout" tone="secondary">
            {client.about}
          </Text>
        </ProfileSection>
      )}

      <ProfileSection title="Contato">
        <ProfileFacts>
          <ProfileFact icon={EnvelopeSimpleIcon} label="E-mail">
            <Text as="span" variant="subheadline" weight="medium" truncate>
              {client.email ?? "Não informado"}
            </Text>
          </ProfileFact>
          <ProfileFact icon={PhoneIcon} label="Telefone">
            <Text as="span" variant="subheadline" weight="medium">
              {phone ?? "Não informado"}
            </Text>
          </ProfileFact>
          {client.city && (
            <ProfileFact icon={MapPinIcon} label="Cidade">
              <Text as="span" variant="subheadline" weight="medium">
                {client.city}
              </Text>
            </ProfileFact>
          )}
          {client.website && (
            <ProfileFact icon={GlobeIcon} label="Site">
              <TextLink href={client.website as Route} {...external}>
                {siteLabel(client.website)}
              </TextLink>
            </ProfileFact>
          )}
          <ProfileFact icon={CalendarBlankIcon} label={`${supplier ? "Fornecedor" : "Cliente"} desde`}>
            <Text as="span" variant="subheadline" weight="medium">
              {longDate(client.createdAt)}
            </Text>
          </ProfileFact>
          <ProfileFact icon={IdentificationCardIcon} label="Identificador">
            <Text as="span" variant="subheadline" weight="medium">
              {client.reference}
            </Text>
          </ProfileFact>
        </ProfileFacts>
      </ProfileSection>

      {client.tags.length > 0 && (
        <ProfileSection title="Etiquetas">
          <ProfileTags>
            {client.tags.map((tag) => (
              <Badge key={tag} size="md">
                {tag}
              </Badge>
            ))}
          </ProfileTags>
        </ProfileSection>
      )}

      {!supplier && client.account && (
        <ProfileSection
          title="Conta corrente"
          aside={
            <TextLink href={`/financeiro/recebimentos?cliente=${client.id}` as Route} className={styles.more}>
              Registrar recebimento
            </TextLink>
          }
        >
          <ProfileFacts>
            <ProfileFact icon={CoinsIcon} label="A receber">
              <Text as="span" variant="subheadline" weight="semibold">
                {formatMoney(client.account.receivable)}
              </Text>
            </ProfileFact>
            <ProfileFact icon={WarningCircleIcon} label="Vencido">
              <Text as="span" variant="subheadline" weight="medium" tone={client.account.overdue > 0 ? "danger" : undefined}>
                {formatMoney(client.account.overdue)}
              </Text>
            </ProfileFact>
            <ProfileFact icon={WalletIcon} label="Crédito">
              <Text as="span" variant="subheadline" weight="medium">
                {formatMoney(client.account.credit)}
              </Text>
            </ProfileFact>
            <ProfileFact icon={ShoppingCartIcon} label="A faturar">
              <Text as="span" variant="subheadline" weight="medium">
                {formatMoney(client.account.toInvoice)}
              </Text>
            </ProfileFact>
            {client.creditLimit !== undefined && (
              <ProfileFact icon={GaugeIcon} label="Limite disponível">
                <Text as="span" variant="subheadline" weight="medium">
                  {formatMoney(client.creditLimit - client.account.receivable - client.account.toInvoice + client.account.credit)} de {formatMoney(client.creditLimit)}
                </Text>
              </ProfileFact>
            )}
            {client.document && (
              <ProfileFact icon={IdentificationCardIcon} label={client.document.length === 14 ? "CNPJ" : "CPF"}>
                <Text as="span" variant="subheadline" weight="medium">
                  {formatTaxId(client.document)}
                </Text>
              </ProfileFact>
            )}
          </ProfileFacts>
        </ProfileSection>
      )}

      {hasSupplierRole && (
        <ProfileSection title="Despesas" aside={<TextLink href={`/despesas?busca=${encodeURIComponent(client.name)}` as Route} className={styles.more}>Ver despesas</TextLink>}>
          <Text variant="footnote" tone="secondary">
            {client.stats.expenses === 0 ? "Nenhuma despesa vinculada ainda" : `${client.stats.expenses} ${client.stats.expenses === 1 ? "despesa vinculada" : "despesas vinculadas"}, ${formatMoney(client.stats.payable)} a pagar`}
          </Text>
        </ProfileSection>
      )}
      {!supplier && <>
      <ProfileSection
        title="Orçamentos"
        aside={
          <TextLink href={"/orcamentos" as Route} className={styles.more}>
            Ver todos
          </TextLink>
        }
      >
        {client.quotes.length === 0 ? (
          <Text variant="footnote" tone="secondary">
            Nenhum orçamento vinculado ainda
          </Text>
        ) : (
          <ProfileList>
            {client.quotes.slice(0, PROFILE_RECENT).map((quote) => {
              const status = quoteStatuses[quote.status];
              return (
                <ProfileRow
                  key={quote.id}
                  href={`/orcamentos/${quote.id}` as Route}
                  icon={ReceiptIcon}
                  title={quote.title}
                  caption={`${quote.number}, ${shortDate(quote.date)}`}
                  end={
                    <>
                      <Text as="span" variant="subheadline" weight="semibold">
                        {formatMoney(quote.amount)}
                      </Text>
                      <Badge tone={status.tone} size="sm" icon={<status.icon />}>
                        {status.label}
                      </Badge>
                    </>
                  }
                />
              );
            })}
          </ProfileList>
        )}
      </ProfileSection>

      <ProfileSection
        title="Projetos"
        aside={
          client.projects.length > PROFILE_RECENT && (
            <TextLink href={`/projetos?busca=${encodeURIComponent(client.name)}` as Route} className={styles.more}>
              Ver todos
            </TextLink>
          )
        }
      >
        {client.projects.length === 0 ? (
          <Text variant="footnote" tone="secondary">
            Nenhum projeto por aqui
          </Text>
        ) : (
          <ProfileList>
            {client.projects.slice(0, PROFILE_RECENT).map((project) => {
              const status = projectStatuses[project.status];
              return (
                <ProfileRow
                  key={project.id}
                  href={`/projetos/${project.id}` as Route}
                  icon={FolderOpenIcon}
                  /* A marca do projeto, e não o glifo de pasta igual em todos: numa lista de cinco projetos
                     o glifo repetido não ajuda ninguém a achar o certo. Sem logo própria, ela empresta a
                     deste cliente, que é justamente quem está sendo visto. */
                  media={
                    <ProjectMark
                      size="sm"
                      project={{
                        id: project.id,
                        name: project.name,
                        hue: project.hue,
                        logoUrl: project.logoUrl,
                        client: { logoUrl: client.companyLogoUrl, avatarUrl: client.avatarUrl },
                      }}
                    />
                  }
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
      </>}
    </>
  );
}
