"use client";

import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  EnvelopeSimpleIcon,
  FireIcon,
  ImageSquareIcon,
  MapPinIcon,
  MedalIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
  TrophyIcon,
  UserIcon,
  XIcon,
  type Icon,
} from "@/components/ui/icon";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useToast } from "@/components/providers/toast-provider";
import { avatarHue } from "@/components/ui/avatar";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Badge } from "@/components/ui/badge";
import { BrandIcon } from "@/components/ui/brand-icon";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { ImageCropDialog } from "@/components/ui/image-crop";
import { Input } from "@/components/ui/input";
import { Tooltip } from "@/components/ui/tooltip";
import { VerifiedSeal } from "@/components/ui/verified-seal";
import { Profile, ProfileTags } from "@/components/ui/profile";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import type { AiUsage } from "@/features/ai/summary";
import type { PointsSummary } from "@/features/gamification/summary";
import { roleBadges, roleLabels } from "@/features/onboarding/labels";
import type { Team, TeamMember } from "@/features/organizations/service";
import type { TeamMember as MemberSummary } from "@/features/organizations/summary";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { changeEmailAction, saveAccountAction, saveResumeAction } from "../actions";
import { searchSkills, skillAreaLabels, skillKey, skillOf } from "../skills";
import { featuredNetworks, hostOf, networkOf, type LinkNetwork } from "../links";
import { accountLimits, resumeLimits, type ResumeLink, type UserImageKind } from "../schemas";
import type { Account, Resume } from "../service";
import { removeUserImage, uploadAvatar } from "../upload";
import type { SecuritySettings as SecurityData } from "../queries";
import { CopyFact, useCollapsingProfile } from "./profile-header";
import { SecuritySections } from "./security-settings";
import { SettingsFact, SettingsPage, SettingsTopic } from "./settings-page";
import styles from "./account-settings.module.css";
import shared from "./settings.module.css";

export type AccountSettingsProps = {
  account: Account;
  /** O currículo da pessoa, de onde saem o título, a cidade, o sobre, as habilidades e os links; nulo sem perfil. */
  resume: Resume | null;
  viewer: TeamMember;
  team: Team | null;
  /** A pessoa no resumo da equipe, com o papel, os números, os projetos e a atividade; nula fora da lista de membros. */
  member: MemberSummary | null;
  points: PointsSummary;
  streak: { days: number; since: string };
  /** Como a pessoa entra, a senha e os autenticadores: a antiga página de segurança (2026-12-06). */
  security: SecurityData;
  ai: AiUsage;
};

/* O papel de acesso em etiqueta, com o mesmo glifo e tom do perfil de membro da equipe. */
const number = new Intl.NumberFormat("pt-BR");
const longDate = (iso: string) => format(parseISO(iso), "d 'de' MMM. 'de' yyyy", { locale: ptBR });

/** Quantas habilidades o cabeçalho mostra antes do "+N". */
const SHOWN_SKILLS = 8;

/** O que a página edita: o nome, da conta, e o currículo inteiro. */
type Values = {
  fullName: string;
  /** Só os dígitos, com DDD. */
  phone: string;
  /** O e-mail de entrada; trocar pede confirmação pelo link que chega no novo. */
  email: string;
  headline: string;
  location: string;
  bio: string;
  skills: string[];
  links: ResumeLink[];
};

const resumeValuesOf = (resume: Resume | null) => ({
  headline: resume?.headline ?? "",
  location: resume?.location ?? "",
  bio: resume?.bio ?? "",
  skills: resume?.skills ?? [],
  links: resume?.links ?? [],
});

const valuesOf = (account: Account, resume: Resume | null): Values => ({
  fullName: account.fullName,
  phone: account.phone,
  email: account.email ?? "",
  ...resumeValuesOf(resume),
});

/* O que vai para o servidor: texto sem espaço nas pontas e sem link vazio. É também o que decide se algo mudou. */
const normalize = (values: Values): Values => ({
  ...values,
  fullName: values.fullName.trim(),
  phone: onlyDigits(values.phone),
  email: values.email.trim().toLowerCase(),
  headline: values.headline.trim(),
  location: values.location.trim(),
  bio: values.bio.trim(),
  links: values.links.map((link) => ({ label: link.label.trim(), url: link.url.trim() })).filter((link) => link.label || link.url),
});

const resumeOf = ({ headline, location, bio, skills, links }: Values) => ({
  headline,
  location,
  bio,
  skills,
  links,
});

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/* O site mora na lista de links com o nome "Site", e as redes são o resto: assim o perfil tem o campo de site no
   desenho da referência sem coluna nova no banco. */
const SITE_LABEL = "Site";
const isSite = (link: ResumeLink) => link.label.trim().toLowerCase() === SITE_LABEL.toLowerCase();

/* A lista de redes sempre termina numa linha vazia, pronta para colar o próximo endereço, enquanto couber. A
   linha vazia some ao salvar, porque `normalize` tira link sem nome e sem endereço. */
const withSlot = (values: Values): Values => {
  const socials = values.links.filter((link) => !isSite(link));
  const open = socials.some((link) => !link.url.trim());
  return open || values.links.length >= resumeLimits.links ? values : { ...values, links: [...values.links, { label: "", url: "" }] };
};

/**
 * As quatro redes fixas no alto de Links e redes: cada uma fica com o primeiro link que leva o nome dela ou aponta para
 * ela. O que sobra são as outras linhas, que sempre terminam na vazia.
 */
const claimFeatured = (links: ResumeLink[]) => {
  const claimed = new Set<number>();
  const slots = featuredNetworks.map(({ network, placeholder }) => {
    const index = links.findIndex(
      (link, position) =>
        !claimed.has(position) && !isSite(link) && (link.label.trim().toLowerCase() === network.label.toLowerCase() || (link.url.trim() !== "" && networkOf(link.url).id === network.id)),
    );
    if (index >= 0) claimed.add(index);
    return { network, placeholder, index: index >= 0 ? index : undefined };
  });
  return { slots, claimed };
};

const featuredInputId = (network: LinkNetwork) => `account-link-${network.id}`;

const imageTitles: Record<UserImageKind, { failed: string; done: string; doneCopy: string }> = {
  avatar: {
    failed: "Não deu para enviar a foto",
    done: "Foto atualizada",
    doneCopy: "Ela já aparece no menu e nos documentos.",
  },
  cover: {
    failed: "Não deu para enviar a capa",
    done: "Capa atualizada",
    doneCopy: "Ela fica no topo do seu perfil.",
  },
};

/**
 * A conta é a página da pessoa (refeita em 2026-09-20 sobre três referências de perfil; reorganizada em 2026-12-06, a
 * pedido, sobre o formulário de perfil de referência). No alto, o `Profile` da casa com a capa, a foto, o nome com o
 * papel, o título, a cidade, a equipe, as habilidades e os números; Salvar e Cancelar moram no topo fixo. Embaixo, à
 * esquerda o que se edita: a **Apresentação** (nome, título e o sobre com o contador, e as linhas com glifo da equipe e
 * do e-mail, só para ler, da cidade e do site), as **Habilidades** e os **Links e redes**, uma linha por rede com o
 * glifo na cor dela e sempre uma vazia no fim. À direita o que se lê: **Detalhes**, **Segurança** (a antiga página) e
 * **Conquistas**. A foto e a capa sobem na hora, fora do Salvar: são arquivo, e não campo.
 */
export function AccountSettings({ account, resume: initialResume, viewer, team, member, points, streak, security, ai }: AccountSettingsProps) {
  const { toast } = useToast();
  const photoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState(() => normalize(valuesOf(account, initialResume)));
  const [values, setValues] = useState<Values>(() => withSlot(saved));
  const form = useRef<HTMLFormElement>(null);
  const [images, setImages] = useState<Record<UserImageKind, string | null>>({
    avatar: account.avatarUrl,
    cover: account.coverUrl,
  });
  const [uploading, setUploading] = useState<UserImageKind | null>(null);
  /* A imagem escolhida espera o recorte antes de subir (a pedido, 2026-12-06): a foto em círculo, a capa na proporção
     da faixa como ela está na tela agora. */
  const [cropping, setCropping] = useState<{ kind: UserImageKind; file: File; aspect: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  useCollapsingProfile(frameRef);
  const [confirmingCover, setConfirmingCover] = useState(false);
  const [removingCover, setRemovingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(security.pendingEmail);
  const [error, setError] = useState<{
    field?: string;
    message: string;
  } | null>(null);

  const seed = account.email ?? account.id;
  const access = roleBadges[viewer.role];
  const changed = !same(normalize(values), saved);
  const name = values.fullName.trim() || "Você";
  const location = values.location.trim();
  const siteIndex = values.links.findIndex(isSite);
  const site = siteIndex >= 0 ? values.links[siteIndex].url : "";
  const socialIndexes = values.links.flatMap((link, index) => (isSite(link) ? [] : [index]));
  const featured = claimFeatured(values.links);
  const otherIndexes = socialIndexes.filter((index) => !featured.claimed.has(index));
  const linksFull = normalize(values).links.length >= resumeLimits.links;

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (error) setError(null);
  };

  const reset = () => {
    setValues(withSlot(saved));
    setError(null);
  };

  /* O endereço dá o nome: o Instagram vira "Instagram", e o que não é rede conhecida leva o domínio. Uma linha
     preenchida abre a próxima vazia, como na referência. */
  const setSocialUrl = (index: number, url: string) => {
    const network = networkOf(url);
    const label = network.id === "site" ? hostOf(url) || "Link" : network.label;
    setValues((current) =>
      withSlot({
        ...current,
        links: current.links.map((link, position) => (position === index ? { label: url.trim() ? label : "", url } : link)),
      }),
    );
    if (error) setError(null);
    /* O endereço de uma das quatro fixas, colado numa linha solta, sobe para o lugar dela: o foco vai junto. */
    if (featured.slots.some((slot) => slot.network.id === network.id && slot.index === undefined)) {
      requestAnimationFrame(() => document.getElementById(featuredInputId(network))?.focus());
    }
  };

  /* A linha fixa guarda o nome da rede mesmo enquanto o endereço ainda não se parece com ela; vazia, o link sai. */
  const setFeaturedUrl = (network: LinkNetwork, index: number | undefined, url: string) => {
    setValues((current) => {
      if (index === undefined)
        return url.trim()
          ? withSlot({
              ...current,
              links: [...current.links, { label: network.label, url }],
            })
          : current;
      if (!url.trim())
        return withSlot({
          ...current,
          links: current.links.filter((_, position) => position !== index),
        });
      return {
        ...current,
        links: current.links.map((link, position) => (position === index ? { label: network.label, url } : link)),
      };
    });
    if (error) setError(null);
  };

  const removeLink = (index: number) =>
    setValues((current) =>
      withSlot({
        ...current,
        links: current.links.filter((_, position) => position !== index),
      }),
    );

  /* O campo de site escreve, troca ou tira o link "Site" da lista. */
  const setSite = (url: string) => {
    setValues((current) => {
      const at = current.links.findIndex(isSite);
      if (!url.trim())
        return {
          ...current,
          links: current.links.filter((_, position) => position !== at),
        };
      if (at >= 0)
        return {
          ...current,
          links: current.links.map((link, position) => (position === at ? { label: SITE_LABEL, url } : link)),
        };
      return {
        ...current,
        links: [{ label: SITE_LABEL, url }, ...current.links],
      };
    });
    if (error) setError(null);
  };

  /* Nome e currículo moram em tabelas e ações diferentes; a página salva os dois de uma vez, e só o que
     mudou, para um erro de um lado não desfazer o outro. */
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || !changed) return;
    setSaving(true);
    setError(null);

    const next = normalize(values);

    if (next.fullName !== saved.fullName || next.phone !== saved.phone) {
      const result = await callAction(saveAccountAction({ fullName: next.fullName, phone: next.phone }));
      if (!result.ok) {
        setSaving(false);
        setError({ field: result.field ?? "fullName", message: result.error });
        return;
      }
    }

    /* O e-mail não muda na hora: o Auth guarda o novo como pendente e manda o link de confirmação para ele. O campo
       volta para o atual, com o aviso do pendente embaixo, até a pessoa clicar no link. */
    let emailSent: string | null = null;
    if (next.email !== saved.email) {
      const result = await callAction(changeEmailAction({ email: next.email }));
      if (!result.ok) {
        setSaving(false);
        setError({ field: result.field ?? "email", message: result.error });
        return;
      }
      emailSent = result.pending;
      setPendingEmail(result.pending);
    }

    let stored: Values = { ...next, email: saved.email };
    if (!same(resumeOf(next), resumeOf(saved))) {
      const result = await callAction(saveResumeAction(resumeOf(next)));
      if (!result.ok) {
        setSaving(false);
        setError({ field: result.field, message: result.error });
        return;
      }
      stored = { fullName: next.fullName, phone: next.phone, email: saved.email, ...resumeValuesOf(result.resume) };
    }

    setSaving(false);
    setSaved(stored);
    setValues(withSlot(stored));
    toast(
      emailSent
        ? { title: "Confirme o novo e-mail", description: `Enviamos um link para ${emailSent}. Até a confirmação, a entrada continua com ${saved.email}.`, tone: "info" }
        : { title: "Perfil salvo", description: "É assim que a equipe e os clientes passam a ver você.", tone: "success" },
    );
  };

  const choose = (kind: UserImageKind, file: File | null) => {
    if (!file) return;
    if (kind === "avatar") {
      setCropping({ kind, file, aspect: 1 });
      return;
    }
    /* A proporção da faixa da capa medida na própria tela: a largura da moldura sobre a altura da capa. */
    const node = frameRef.current;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const height = node ? parseFloat(getComputedStyle(node).getPropertyValue("--profile-cover-height")) * rem : 0;
    const aspect = node && height > 0 ? node.clientWidth / height : 4;
    setCropping({ kind, file, aspect: Math.min(8, Math.max(2, aspect)) });
  };

  const pick = async (kind: UserImageKind, file: File | null) => {
    if (!file) return;
    setUploading(kind);
    const result = await uploadAvatar(file, kind);
    setUploading(null);
    if (!result.ok) {
      toast({
        title: imageTitles[kind].failed,
        description: result.error,
        tone: "danger",
      });
      return;
    }
    setImages((current) => ({ ...current, [kind]: result.url }));
    toast({
      title: imageTitles[kind].done,
      description: imageTitles[kind].doneCopy,
      tone: "success",
    });
  };

  const removeCover = async () => {
    setRemovingCover(true);
    const result = await removeUserImage("cover");
    setRemovingCover(false);
    setConfirmingCover(false);
    if (!result.ok) {
      toast({
        title: "Não deu para tirar a capa",
        description: result.error,
        tone: "danger",
      });
      return;
    }
    setImages((current) => ({ ...current, cover: null }));
    toast({
      title: "Capa removida",
      description: "O topo do perfil voltou para a sua cor.",
      tone: "success",
    });
  };

  /* O selo azul na quina da foto (a pedido, 2026-12-06): só com o perfil salvo completo, foto, nome, título, sobre,
     cidade, pelo menos uma habilidade e pelo menos um link. Conta o que está salvo, e não o rascunho do formulário. */
  const complete =
    Boolean(images.avatar) && Boolean(saved.fullName) && Boolean(saved.headline) && Boolean(saved.bio) && Boolean(saved.location) && saved.skills.length > 0 && saved.links.some((link) => link.url.trim() !== "");

  const errorOf = (field: string) => (error?.field === field ? error.message : undefined);

  const achievements: {
    id: string;
    icon: Icon;
    hue: string;
    label: string;
    value: string;
    caption: string;
  }[] = [
    {
      id: "points",
      icon: TrophyIcon,
      hue: "var(--sys-yellow)",
      label: "Pontos",
      value: number.format(points.points),
      caption: `${number.format(points.dailyPoints)} por dia no ritmo atual`,
    },
    {
      id: "rank",
      icon: MedalIcon,
      hue: "var(--sys-indigo)",
      label: "Posição",
      value: `#${number.format(points.rank)}`,
      caption: "Entre todas as pessoas da Specular",
    },
    {
      id: "streak",
      icon: FireIcon,
      hue: "var(--sys-orange)",
      label: "Sequência",
      value: `${number.format(streak.days)} ${streak.days === 1 ? "dia" : "dias"}`,
      caption: `Desde ${longDate(streak.since)}`,
    },
  ];

  return (
    <SettingsPage ai={ai}>
      {/* Salvar e cancelar no topo fixo, no padrão das outras páginas, à vista em qualquer ponto do formulário. */}
      <HeaderSlot position="action">
        <HeaderAction variant="secondary" label="Cancelar" icon={ArrowCounterClockwiseIcon} disabled={!changed || saving} onClick={reset} />
        <HeaderAction label="Salvar" icon={CheckIcon} loading={saving} disabled={!changed} onClick={() => form.current?.requestSubmit()} />
      </HeaderSlot>

      <form ref={form} className={styles.form} onSubmit={(event) => void save(event)} noValidate>
        <div ref={frameRef} className={styles.frame}>
          <Profile
            hue={avatarHue(seed)}
            cover={images.cover}
            coverAction={
              <span className={styles.glass}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  radius="md"
                  iconStart={<ImageSquareIcon />}
                  loading={uploading === "cover"}
                  background="var(--glass-layer-bg)"
                  foreground="var(--color-label)"
                  onClick={() => coverInput.current?.click()}
                >
                  {images.cover ? "Trocar capa" : "Adicionar capa"}
                </Button>
                {images.cover && (
                  <IconButton
                    label="Tirar capa"
                    variant="outline"
                    size="sm"
                    radius="md"
                    background="var(--glass-layer-bg)"
                    foreground="var(--color-label)"
                    disabled={uploading === "cover"}
                    onClick={() => setConfirmingCover(true)}
                  >
                    <TrashIcon />
                  </IconButton>
                )}
              </span>
            }
            avatar={{ name, src: images.avatar ?? undefined, seed }}
            photoShape="circle"
            photoBorder
            photoEdit={{ label: images.avatar ? "Trocar foto" : "Enviar foto", loading: uploading === "avatar", onClick: () => photoInput.current?.click() }}
            photoAction={
              complete ? (
                <Tooltip content="Perfil completo: foto, título, sobre, cidade, habilidades e links preenchidos">
                  <span className={styles.seal} role="img" aria-label="Perfil completo">
                    <VerifiedSeal className={styles.sealIcon} />
                  </span>
                </Tooltip>
              ) : undefined
            }
            /* O nome como usuário, com o @ e sem espaços (a pedido, 2026-12-06), no gradiente com brilho. */
            title={`@${name.replace(/\s+/g, "")}`}
            titleEffect="shine"
            badges={
              <>
                <Badge tone={access.tone} size="sm" icon={<access.icon />}>
                  {roleLabels[viewer.role]}
                </Badge>
                {/* Os dados só como ícone, ao lado do papel e na altura do selo (a pedido, 2026-12-06). */}
                <CopyFact icon={UserIcon} label="Nome" value={values.fullName.trim()} />
                <CopyFact icon={MapPinIcon} label="Cidade" value={location} />
                <CopyFact icon={EnvelopeSimpleIcon} label="E-mail" value={account.email ?? ""} />
              </>
            }
            subtitle={values.headline.trim() || undefined}
            statsLayout="aside"
            subtitleTone="muted"
          >
            {values.skills.length > 0 && (
              <ProfileTags>
                {values.skills.slice(0, SHOWN_SKILLS).map((skill) => (
                  <Badge key={skill} size="sm" icon={<SkillMedia name={skill} />}>
                    {skill}
                  </Badge>
                ))}
                {values.skills.length > SHOWN_SKILLS && (
                  <Badge size="sm" tone="neutral">
                    +{values.skills.length - SHOWN_SKILLS}
                  </Badge>
                )}
              </ProfileTags>
            )}
          </Profile>
        </div>

        <input
          ref={photoInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={shared.fileInput}
          aria-label="Enviar a sua foto"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = "";
            choose("avatar", file);
          }}
        />
        <input
          ref={coverInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={shared.fileInput}
          aria-label="Enviar a capa do perfil"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = "";
            choose("cover", file);
          }}
        />

        {/* Os tópicos soltos, um embaixo do outro e na ordem pedida (2026-12-06): o título e os campos em colunas,
            sem cartão, separados por um fio fino. */}
        <div className={styles.topics}>
          <SettingsTopic title="Apresentação">
            <div className={shared.topicGrid}>
              <Field label="Nome" required error={errorOf("fullName")}>
                <Input
                  type="text"
                  value={values.fullName}
                  maxLength={accountLimits.fullName}
                  autoComplete="name"
                  disabled={saving}
                  invalid={Boolean(errorOf("fullName"))}
                  onChange={(event) => set("fullName", event.target.value)}
                />
              </Field>
              <Field label="Título" error={errorOf("headline")}>
                <Input
                  type="text"
                  value={values.headline}
                  maxLength={resumeLimits.headline}
                  placeholder="Ex.: designer de produto e desenvolvedor web"
                  disabled={saving}
                  invalid={Boolean(errorOf("headline"))}
                  onChange={(event) => set("headline", event.target.value)}
                />
              </Field>
              <div className={`${styles.withHint} ${shared.topicFull}`}>
                <Field label="Sobre você" error={errorOf("bio")}>
                  <Textarea
                    rows={4}
                    value={values.bio}
                    maxLength={resumeLimits.bio}
                    placeholder="Como você trabalha, com quem já trabalhou, o que gosta de fazer."
                    disabled={saving}
                    invalid={Boolean(errorOf("bio"))}
                    onChange={(event) => set("bio", event.target.value)}
                  />
                </Field>
                <Text variant="caption1" tone="tertiary" className={styles.counter}>
                  {values.bio.length} de {resumeLimits.bio}
                </Text>
              </div>
              <Field label="Cidade" error={errorOf("location")}>
                <Input
                  type="text"
                  value={values.location}
                  maxLength={resumeLimits.location}
                  placeholder="Cidade, estado"
                  autoComplete="address-level2"
                  disabled={saving}
                  invalid={Boolean(errorOf("location"))}
                  onChange={(event) => set("location", event.target.value)}
                />
              </Field>
              <Field label="Site">
                <Input type="url" value={site} inputMode="url" spellCheck={false} placeholder="https://seusite.com.br" disabled={saving} onChange={(event) => setSite(event.target.value)} />
              </Field>
              <Field label="Telefone" error={errorOf("phone")}>
                <Input
                  type="tel"
                  mask="phone"
                  value={values.phone}
                  placeholder="(11) 99999-9999"
                  autoComplete="tel-national"
                  disabled={saving}
                  invalid={Boolean(errorOf("phone"))}
                  onChange={(event) => set("phone", onlyDigits(event.target.value))}
                />
              </Field>
              <div className={styles.withHint}>
                <Field label="E-mail" error={errorOf("email")}>
                  <Input
                    type="email"
                    value={values.email}
                    inputMode="email"
                    autoComplete="email"
                    spellCheck={false}
                    disabled={saving}
                    invalid={Boolean(errorOf("email"))}
                    onChange={(event) => set("email", event.target.value)}
                  />
                </Field>
                {pendingEmail && pendingEmail !== saved.email ? (
                  <Text variant="caption1" tone="secondary">
                    Esperando a confirmação de {pendingEmail}: abra o link que enviamos para ele.
                  </Text>
                ) : (
                  values.email.trim().toLowerCase() !== saved.email && (
                    <Text variant="caption1" tone="secondary">
                      Ao salvar, enviamos um link de confirmação para o novo e-mail.
                    </Text>
                  )
                )}
              </div>
              {error && !error.field && (
                <Text variant="footnote" tone="danger" role="alert" className={shared.topicFull}>
                  {error.message}
                </Text>
              )}
            </div>
          </SettingsTopic>

          <SettingsTopic title="Detalhes">
            <dl className={shared.topicGrid}>
              <SettingsFact label="Equipe">{team?.name ?? "Sem equipe"}</SettingsFact>
              <SettingsFact label="Acesso">{roleLabels[viewer.role]}</SettingsFact>
              {member && <SettingsFact label="Função">{member.role}</SettingsFact>}
              {member && <SettingsFact label="Na equipe desde">{longDate(member.joinedAt)}</SettingsFact>}
              <SettingsFact label="Na Specular desde">{longDate(streak.since)}</SettingsFact>
            </dl>
          </SettingsTopic>

          {/* A segurança, que tinha página própria, mora aqui desde 2026-12-06 (a pedido). */}
          <SecuritySections {...security} />

          <SettingsTopic
            title="Habilidades"
            aside={
              <Text as="span" variant="caption1" tone="tertiary">
                {values.skills.length} de {resumeLimits.skills}
              </Text>
            }
          >
            <SkillsEditor value={values.skills} disabled={saving} error={errorOf("skills")} onChange={(skills) => set("skills", skills)} />
          </SettingsTopic>

          {/* Uma linha por rede, com o glifo na cor dela, o endereço e o tirar, em colunas, e sempre uma vazia no fim. */}
          <SettingsTopic
            title="Links e redes"
            aside={
              <Text as="span" variant="caption1" tone="tertiary" numeric>
                {normalize(values).links.length} de {resumeLimits.links}
              </Text>
            }
          >
            {/* Enxuto (2026-12-06, a pedido: "deixe links e redes mais minimalista"): linhas sem caixa, só a logo, o
                endereço e um fio embaixo; a logo das fixas ainda vazias fica apagada, e o tirar aparece ao passar. */}
            <ul className={styles.links} aria-label="Links e redes">
              {featured.slots.map(({ network, placeholder, index }) => {
                const link = index === undefined ? undefined : values.links[index];
                return (
                  <li key={network.id} className={styles.linkRow} data-empty={!link || undefined}>
                    <NetworkLogo network={network} />
                    <Input
                      id={featuredInputId(network)}
                      type="url"
                      className={styles.linkField}
                      value={link?.url ?? ""}
                      inputMode="url"
                      spellCheck={false}
                      placeholder={placeholder}
                      aria-label={`Link do ${network.label}`}
                      disabled={saving || (index === undefined && linksFull)}
                      invalid={index !== undefined && Boolean(errorOf(`links.${index}.url`))}
                      onChange={(event) => setFeaturedUrl(network, index, event.target.value)}
                    />
                    {link && (
                      <button type="button" className={styles.linkRemove} aria-label={`Tirar ${network.label}`} disabled={saving} onClick={() => removeLink(index as number)}>
                        <XIcon weight="bold" />
                      </button>
                    )}
                  </li>
                );
              })}
              {otherIndexes.map((index) => {
                const link = values.links[index];
                const network = networkOf(link.url);
                const empty = !link.url.trim();
                return (
                  <li key={index} className={styles.linkRow} data-empty={empty || undefined}>
                    {empty ? <PlusIcon aria-hidden="true" className={styles.rowGlyph} /> : <NetworkLogo network={network} />}
                    <Input
                      type="url"
                      className={styles.linkField}
                      value={link.url}
                      inputMode="url"
                      spellCheck={false}
                      placeholder="Adicionar outro link"
                      aria-label={empty ? "Adicionar outro link" : `Link do ${link.label || network.label}`}
                      disabled={saving}
                      invalid={Boolean(errorOf(`links.${index}.url`))}
                      onChange={(event) => setSocialUrl(index, event.target.value)}
                    />
                    {!empty && (
                      <button type="button" className={styles.linkRemove} aria-label={`Tirar ${link.label || network.label}`} disabled={saving} onClick={() => removeLink(index)}>
                        <XIcon weight="bold" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </SettingsTopic>

          <SettingsTopic title="Conquistas">
            <dl className={shared.topicGrid} data-columns="3">
              {achievements.map((entry) => (
                <div key={entry.id} className={shared.fact}>
                  <Text as="dt" variant="footnote" tone="secondary">
                    {entry.label}
                  </Text>
                  <Text as="dd" variant="callout" weight="semibold" numeric>
                    {entry.value}
                  </Text>
                  <Text as="span" variant="caption1" tone="tertiary">
                    {entry.caption}
                  </Text>
                </div>
              ))}
            </dl>
          </SettingsTopic>
        </div>
      </form>

      <ImageCropDialog
        file={cropping?.file ?? null}
        title={cropping?.kind === "cover" ? "Ajustar capa" : "Ajustar foto"}
        aspect={cropping?.aspect ?? 1}
        shape={cropping?.kind === "avatar" ? "circle" : "rect"}
        outputWidth={cropping?.kind === "cover" ? 2048 : 1024}
        onCancel={() => setCropping(null)}
        onConfirm={(file) => {
          const kind = cropping?.kind;
          setCropping(null);
          if (kind) void pick(kind, file);
        }}
      />

      <ConfirmDialog
        open={confirmingCover}
        title="Tirar a capa?"
        description="O topo do perfil volta para a sua cor. A imagem é apagada e não dá para recuperar."
        confirmLabel="Tirar capa"
        pendingLabel="Tirando"
        pending={removingCover}
        onClose={() => setConfirmingCover(false)}
        onConfirm={() => void removeCover()}
      />
    </SettingsPage>
  );
}

/**
 * As habilidades separadas por item (2026-12-06, a pedido: "habilidades faça separar por item, fica melhor"), sobre o
 * catálogo de `../skills` (a pedido: "mapear tecnologias e soft skills, cada uma com um ícone e logos reais"). O campo
 * só para escrever, com o adicionar ao lado (o Enter e a vírgula também adicionam). As do catálogo aparecem como
 * complemento do que se escreve (a pedido: "aparecer conforme escreve no input e não aparecer todas"): no máximo cinco,
 * numa lista colada embaixo do campo, a primeira já marcada, as setas andando e o Enter escolhendo. Embaixo, cada
 * habilidade numa ficha fina com a logo ou o glifo e o tirar, separadas entre ferramentas e comportamentais. O que foi
 * escrito e está no catálogo entra com o nome dele ("nextjs" vira "Next.js"); repetida não entra de novo.
 */
function SkillsEditor({ value, disabled, error, onChange }: { value: string[]; disabled?: boolean; error?: string; onChange: (skills: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const full = value.length >= resumeLimits.skills;
  const matches = full ? [] : searchSkills(draft, value, 5);

  const addNames = (names: string[]) => {
    const known = new Set(value.map(skillKey));
    const next = [...value];
    for (const raw of names) {
      const name = (skillOf(raw)?.label ?? raw.trim()).slice(0, resumeLimits.skill);
      const key = skillKey(name);
      if (!key || next.length >= resumeLimits.skills || known.has(key)) continue;
      known.add(key);
      next.push(name);
    }
    if (next.length !== value.length) onChange(next);
  };

  const add = (text: string) => {
    addNames(text.split(","));
    setDraft("");
  };

  const groups = [
    { id: "tool", title: "Ferramentas e tecnologias", items: value.filter((skill) => skillOf(skill)?.kind !== "soft") },
    { id: "soft", title: "Comportamentais", items: value.filter((skill) => skillOf(skill)?.kind === "soft") },
  ].filter((group) => group.items.length > 0);

  return (
    <div className={styles.skills}>
      <div className={styles.skillAdd}>
        <Field label="Nova habilidade" error={error}>
          <Autocomplete
            value={draft}
            listLabel="Habilidades do catálogo"
            options={matches.map((skill) => ({ id: skillKey(skill.label), label: skill.label, media: <SkillMedia name={skill.label} />, caption: skillAreaLabels[skill.area] }))}
            maxLength={resumeLimits.skill * 4}
            placeholder={full ? "Chegou ao limite de habilidades" : "Comece a escrever: Figma, React, Liderança…"}
            disabled={disabled || full}
            onValueChange={setDraft}
            onPick={(option) => {
              addNames([option.label]);
              setDraft("");
            }}
            onEnter={add}
            onKeyDown={(event) => {
              if (event.key === ",") {
                event.preventDefault();
                add(draft);
              }
            }}
          />
        </Field>
        <Button type="button" variant="outline" size="md" radius="md" iconStart={<PlusIcon />} disabled={disabled || full || !draft.trim()} onClick={() => add(draft)}>
          Adicionar
        </Button>
      </div>

      {value.length === 0 ? (
        <Text variant="footnote" tone="tertiary">
          Nenhuma habilidade ainda.
        </Text>
      ) : (
        groups.map((group) => (
          <div key={group.id} className={styles.skillGroup}>
            <Text as="span" variant="caption1" weight="medium" tone="tertiary">
              {group.title}
            </Text>
            <ul className={styles.skillList} aria-label={group.title}>
              {group.items.map((skill) => (
                <li key={skill} className={styles.skillItem}>
                  <SkillMedia name={skill} />
                  <Text as="span" variant="caption1" weight="medium" tone="inherit" truncate>
                    {skill}
                  </Text>
                  <button type="button" className={styles.skillRemove} aria-label={`Tirar ${skill}`} disabled={disabled} onClick={() => onChange(value.filter((item) => item !== skill))}>
                    <XIcon weight="bold" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

/** A logo real da ferramenta, o glifo da comportamental ou, fora do catálogo, a etiqueta. */
function SkillMedia({ name }: { name: string }) {
  const skill = skillOf(name);
  if (skill?.logo) return <BrandIcon name={skill.logo} color={!skill.mono} className={styles.skillMedia} />;
  const Glyph = skill?.icon ?? TagIcon;
  return <Glyph aria-hidden="true" weight="duotone" className={styles.skillMedia} data-tone={skill ? "soft" : "other"} />;
}

/** A logo real da rede, na cor da marca; as de uma cor só seguem a cor do texto. Sem logo, o glifo no matiz da rede. */
function NetworkLogo({ network }: { network: LinkNetwork }) {
  if (network.logo) return <BrandIcon name={network.logo} color={!network.mono} className={styles.rowLogo} />;
  return <network.icon weight="fill" aria-hidden="true" className={styles.rowGlyph} style={{ color: network.hue } as CSSProperties} />;
}
