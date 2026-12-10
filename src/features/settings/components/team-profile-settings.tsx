"use client";

import { ArrowCounterClockwiseIcon, ArrowRightIcon, CheckIcon, EnvelopeSimpleIcon, GlobeIcon, ImageSquareIcon, MapPinIcon, PhoneIcon, TrashIcon, UploadSimpleIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar, avatarHue } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { ImageCropDialog } from "@/components/ui/image-crop";
import { Input } from "@/components/ui/input";
import { Profile, ProfileTags } from "@/components/ui/profile";
import { Select } from "@/components/ui/select";
import { StoredImage } from "@/components/ui/stored-image";
import { Text } from "@/components/ui/text";
import type { AiUsage } from "@/features/ai/summary";
import { industryLabels, industryOptions, roleBadges, roleLabels } from "@/features/onboarding/labels";
import { saveTeamAction } from "@/features/organizations/actions";
import { organizationLimits, type ImageKind, type OrganizationIndustry } from "@/features/organizations/schemas";
import type { Team, TeamInvite, TeamMember } from "@/features/organizations/service";
import { removeTeamImage, uploadTeamImage } from "@/features/organizations/upload";
import { callAction } from "@/lib/action";
import { onlyDigits } from "@/lib/masks";
import { CopyFact, useCollapsingProfile } from "./profile-header";
import { SettingsFact, SettingsPage, SettingsTopic } from "./settings-page";
import styles from "./account-settings.module.css";
import own from "./team-profile-settings.module.css";
import shared from "./settings.module.css";

export type TeamProfileSettingsProps = {
  team: Team;
  viewer: TeamMember;
  members: TeamMember[];
  invites: TeamInvite[];
  ai: AiUsage;
};

/** O que a página edita: os dados da equipe que a gaveta de equipe também edita. */
type Values = {
  name: string;
  industry: OrganizationIndustry | undefined;
  website: string;
  email: string;
  /** Só os dígitos, com DDD. */
  phone: string;
  city: string;
  state: string;
};

const valuesOf = (team: Team): Values => ({
  name: team.name,
  industry: team.industry ?? undefined,
  website: team.website ?? "",
  email: team.email ?? "",
  phone: team.phone ?? "",
  city: team.city ?? "",
  state: team.state ?? "",
});

const normalize = (values: Values): Values => ({
  name: values.name.trim(),
  industry: values.industry,
  website: values.website.trim(),
  email: values.email.trim().toLowerCase(),
  phone: onlyDigits(values.phone),
  city: values.city.trim(),
  state: values.state.trim().toUpperCase(),
});

const same = (a: Values, b: Values) => JSON.stringify(a) === JSON.stringify(b);

const imageTitles: Record<ImageKind, { failed: string; done: string; doneCopy: string; removed: string; removedCopy: string }> = {
  logo: {
    failed: "Não deu para enviar o ícone",
    done: "Ícone atualizado",
    doneCopy: "Ele já aparece no menu e no seletor de equipe.",
    removed: "Ícone removido",
    removedCopy: "O menu e os documentos passam a mostrar o desenho gerado da equipe.",
  },
  banner: {
    failed: "Não deu para enviar a capa",
    done: "Capa atualizada",
    doneCopy: "Ela fica no topo do perfil da equipe.",
    removed: "Capa removida",
    removedCopy: "O topo do perfil volta à cor da equipe.",
  },
  horizontal: {
    failed: "Não deu para enviar a logo horizontal",
    done: "Logo horizontal atualizada",
    doneCopy: "Ela já vai no cabeçalho dos orçamentos.",
    removed: "Logo horizontal removida",
    removedCopy: "Os documentos voltam a mostrar o ícone com o nome.",
  },
};

/* A pergunta antes de apagar uma versão da marca: o arquivo sai do armazenamento e não volta. */
const removals: Partial<Record<ImageKind, { title: string; description: string }>> = {
  logo: { title: "Remover o ícone?", description: "O arquivo é apagado, e o menu, o avatar e os documentos passam a mostrar o desenho gerado da equipe." },
  horizontal: { title: "Remover a logo horizontal?", description: "O arquivo é apagado, e os documentos voltam a mostrar o ícone com o nome da equipe." },
};

/** Uma versão da marca: a prévia, o nome, onde ela aparece e as ações de quem edita. */
function BrandMark({ label, hint, preview, wide = false, actions }: { label: string; hint: string; preview: ReactNode; wide?: boolean; actions?: ReactNode }) {
  return (
    <div className={own.mark}>
      {/* A horizontal vai para o documento, que é papel em qualquer tema: a prévia mostra a folha, e não a tela. */}
      <span className={own.markPreview} data-scheme={wide ? "light" : undefined} data-wide={wide || undefined}>
        {preview}
      </span>
      <span className={own.markText}>
        <Text as="span" variant="subheadline" weight="medium">
          {label}
        </Text>
        <Text as="span" variant="caption1" tone="secondary">
          {hint}
        </Text>
      </span>
      {actions && <div className={own.markActions}>{actions}</div>}
    </div>
  );
}

/** Quantas pessoas o cabeçalho mostra antes do "+N". */
const SHOWN_MEMBERS = 8;

/**
 * O perfil da equipe nas configurações (2026-12-07, a pedido: "coloque nas configurações uma edição da equipe, igual
 * tem em conta, deixe a interface quase idêntica mas que faça sentido"). O mesmo desenho da conta: no alto, o `Profile`
 * com a capa (o banner da equipe), a logo redonda, o nome, a área de atuação, o contato só como ícone, as pessoas e os
 * números, recolhendo com o scroll; Salvar e Cancelar no topo fixo. Embaixo, a **Apresentação** com o que a gaveta de
 * equipe edita (nome, área, site, e-mail, telefone, cidade e estado), os **Detalhes** só para ler e as **Pessoas**, com
 * o caminho para a página de membros. A logo e a capa sobem na hora, fora do Salvar, como na conta. Só o dono e os
 * administradores editam; o resto da equipe lê.
 */
export function TeamProfileSettings({ team, viewer, members, invites, ai }: TeamProfileSettingsProps) {
  const { toast } = useToast();
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);
  const horizontalInput = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState(() => normalize(valuesOf(team)));
  const [values, setValues] = useState<Values>(saved);
  const [images, setImages] = useState<Record<ImageKind, string | null>>({ logo: team.logoUrl, banner: team.bannerUrl, horizontal: team.horizontalLogoUrl });
  const [uploading, setUploading] = useState<ImageKind | null>(null);
  const [cropping, setCropping] = useState<{ kind: ImageKind; file: File; aspect: number } | null>(null);
  const [removing, setRemoving] = useState<{ kind: ImageKind; pending: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useCollapsingProfile(frameRef);

  const canEdit = viewer.role === "owner" || viewer.role === "admin";
  const locked = saving || !canEdit;
  const changed = !same(normalize(values), saved);
  const name = values.name.trim() || "Sua equipe";
  const access = roleBadges[viewer.role];
  const place = [saved.city, saved.state].filter(Boolean).join(", ");

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (error) setError(null);
  };

  const reset = () => {
    setValues(saved);
    setError(null);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (saving || !changed || !canEdit) return;
    const next = normalize(values);
    if (!next.industry) {
      setError("Escolha a área de atuação da equipe.");
      return;
    }
    setSaving(true);
    setError(null);
    const result = await callAction(
      saveTeamAction({ organizationId: team.id, name: next.name, industry: next.industry, website: next.website, email: next.email, phone: next.phone, city: next.city, state: next.state }),
    );
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const stored = normalize(valuesOf(result.data));
    setSaved(stored);
    setValues(stored);
    toast({ title: "Equipe salva", description: "É assim que clientes e convidados passam a ver a equipe.", tone: "success" });
    router.refresh();
  };

  const choose = (kind: ImageKind, file: File | null) => {
    if (!file) return;
    /* A horizontal sobe sem corte: a proporção é a da marca, e o SVG não passa por canvas. */
    if (kind === "horizontal") {
      void pick(kind, file);
      return;
    }
    if (kind === "logo") {
      setCropping({ kind, file, aspect: 1 });
      return;
    }
    /* A proporção da faixa da capa medida na própria tela, como na conta. */
    const node = frameRef.current;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const height = node ? parseFloat(getComputedStyle(node).getPropertyValue("--profile-cover-height")) * rem : 0;
    const aspect = node && height > 0 ? node.clientWidth / height : 4;
    setCropping({ kind, file, aspect: Math.min(8, Math.max(2, aspect)) });
  };

  const pick = async (kind: ImageKind, file: File) => {
    setUploading(kind);
    const result = await uploadTeamImage(team.id, file, kind);
    setUploading(null);
    if (!result.ok) {
      toast({ title: imageTitles[kind].failed, description: result.error, tone: "danger" });
      return;
    }
    setImages((current) => ({ ...current, [kind]: result.data }));
    toast({ title: imageTitles[kind].done, description: imageTitles[kind].doneCopy, tone: "success" });
    router.refresh();
  };

  const remove = async () => {
    if (!removing || removing.pending) return;
    const { kind } = removing;
    setRemoving({ kind, pending: true });
    const result = await removeTeamImage(team.id, kind);
    setRemoving(null);
    if (!result.ok) {
      toast({ title: "Não deu para remover", description: result.error, tone: "danger" });
      return;
    }
    setImages((current) => ({ ...current, [kind]: null }));
    toast({ title: imageTitles[kind].removed, description: imageTitles[kind].removedCopy, tone: "success" });
    router.refresh();
  };

  const openPicker = (kind: ImageKind) => {
    const inputs = { logo: logoInput, banner: bannerInput, horizontal: horizontalInput };
    inputs[kind].current?.click();
  };

  /* Enviar ou trocar, e remover quando há imagem: os botões de contorno pequenos da casa. */
  const markActions = (kind: ImageKind, label: string) =>
    canEdit ? (
      <>
        <Button type="button" variant="outline" size="sm" radius="md" iconStart={<UploadSimpleIcon />} loading={uploading === kind} disabled={uploading !== null && uploading !== kind} onClick={() => openPicker(kind)}>
          {images[kind] ? "Trocar" : "Enviar"}
        </Button>
        {images[kind] && (
          <Button type="button" variant="outline" size="sm" radius="md" iconStart={<TrashIcon />} aria-label={`Remover ${label}`} disabled={uploading !== null} onClick={() => setRemoving({ kind, pending: false })}>
            Remover
          </Button>
        )}
      </>
    ) : undefined;

  const removal = removing ? removals[removing.kind] : undefined;

  return (
    <SettingsPage ai={ai}>
      {canEdit && (
        <HeaderSlot position="action">
          <HeaderAction variant="secondary" label="Cancelar" icon={ArrowCounterClockwiseIcon} disabled={!changed || saving} onClick={reset} />
          <HeaderAction label="Salvar" icon={CheckIcon} loading={saving} disabled={!changed} onClick={() => form.current?.requestSubmit()} />
        </HeaderSlot>
      )}

      <form ref={form} className={styles.form} onSubmit={(event) => void save(event)} noValidate>
        <div ref={frameRef} className={styles.frame}>
          <Profile
            hue={avatarHue(team.id)}
            cover={images.banner}
            coverAction={
              canEdit ? (
                <span className={styles.glass}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    radius="md"
                    iconStart={<ImageSquareIcon />}
                    loading={uploading === "banner"}
                    background="var(--glass-layer-bg)"
                    foreground="var(--color-label)"
                    onClick={() => bannerInput.current?.click()}
                  >
                    {images.banner ? "Trocar capa" : "Adicionar capa"}
                  </Button>
                </span>
              ) : undefined
            }
            avatar={{ name, src: images.logo ?? undefined, seed: team.id }}
            photoShape="circle"
            photoBorder
            photoEdit={canEdit ? { label: images.logo ? "Trocar ícone" : "Enviar ícone", loading: uploading === "logo", onClick: () => logoInput.current?.click() } : undefined}
            title={name}
            titleEffect="shine"
            badges={
              <>
                <Badge tone={access.tone} size="sm" icon={<access.icon />}>
                  {roleLabels[viewer.role]}
                </Badge>
                <CopyFact icon={GlobeIcon} label="Site" value={saved.website} />
                <CopyFact icon={EnvelopeSimpleIcon} label="E-mail" value={saved.email} />
                <CopyFact icon={PhoneIcon} label="Telefone" value={saved.phone} />
                <CopyFact icon={MapPinIcon} label="Cidade" value={place} />
              </>
            }
            subtitle={saved.industry ? industryLabels[saved.industry] : undefined}
            subtitleTone="muted"
            statsLayout="aside"
            stats={[
              { label: members.length === 1 ? "Pessoa" : "Pessoas", value: String(members.length) },
              { label: invites.length === 1 ? "Convite" : "Convites", value: String(invites.length) },
            ]}
          >
            {members.length > 0 && (
              <ProfileTags>
                {members.slice(0, SHOWN_MEMBERS).map((member) => (
                  <Badge key={member.userId} size="sm" icon={<Avatar name={member.name ?? member.email ?? "?"} src={member.avatarUrl ?? undefined} seed={member.email ?? member.userId} size="xs" />}>
                    {member.name ?? member.email ?? "Sem nome"}
                  </Badge>
                ))}
                {members.length > SHOWN_MEMBERS && (
                  <Badge size="sm" tone="neutral">
                    +{members.length - SHOWN_MEMBERS}
                  </Badge>
                )}
              </ProfileTags>
            )}
          </Profile>
        </div>

        <input
          ref={logoInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={shared.fileInput}
          aria-label="Enviar o ícone da equipe"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = "";
            choose("logo", file);
          }}
        />
        <input
          ref={bannerInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={shared.fileInput}
          aria-label="Enviar a capa da equipe"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = "";
            choose("banner", file);
          }}
        />
        <input
          ref={horizontalInput}
          type="file"
          accept="image/svg+xml,.svg,image/png,image/jpeg,image/webp"
          className={shared.fileInput}
          aria-label="Enviar a logo horizontal da equipe"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null;
            event.target.value = "";
            choose("horizontal", file);
          }}
        />

        <div className={styles.topics}>
          <SettingsTopic title="Apresentação">
            <div className={shared.topicGrid}>
              <Field label="Nome da equipe" required>
                <Input
                  type="text"
                  value={values.name}
                  maxLength={organizationLimits.name}
                  placeholder="Como a equipe se chama"
                  autoComplete="organization"
                  disabled={locked}
                  onChange={(event) => set("name", event.target.value)}
                />
              </Field>
              <Field label="Área de atuação" required>
                <Select label="Área de atuação" options={industryOptions} value={values.industry} placeholder="Escolha a área" disabled={locked} onChange={(industry) => set("industry", industry)} />
              </Field>
              <Field label="Site">
                <Input type="url" value={values.website} inputMode="url" spellCheck={false} placeholder="https://suaequipe.com.br" disabled={locked} onChange={(event) => set("website", event.target.value)} />
              </Field>
              <Field label="E-mail comercial">
                <Input
                  type="email"
                  value={values.email}
                  maxLength={organizationLimits.email}
                  inputMode="email"
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="contato@suaequipe.com.br"
                  disabled={locked}
                  onChange={(event) => set("email", event.target.value)}
                />
              </Field>
              <Field label="Telefone comercial">
                <Input
                  type="tel"
                  mask="phone"
                  value={values.phone}
                  placeholder="(11) 99999-9999"
                  autoComplete="tel-national"
                  disabled={locked}
                  onChange={(event) => set("phone", onlyDigits(event.target.value))}
                />
              </Field>
              <div className={own.pair}>
                <Field label="Cidade">
                  <Input
                    type="text"
                    value={values.city}
                    maxLength={organizationLimits.city}
                    placeholder="São Paulo"
                    autoComplete="address-level2"
                    disabled={locked}
                    onChange={(event) => set("city", event.target.value)}
                  />
                </Field>
                <Field label="Estado">
                  <Input
                    type="text"
                    value={values.state}
                    maxLength={2}
                    placeholder="SP"
                    autoComplete="address-level1"
                    disabled={locked}
                    onChange={(event) => set("state", event.target.value.replace(/[^a-z]/gi, "").slice(0, 2).toUpperCase())}
                  />
                </Field>
              </div>
              {error && (
                <Text variant="footnote" tone="danger" role="alert" className={shared.topicFull}>
                  {error}
                </Text>
              )}
              {!canEdit && (
                <Text variant="footnote" tone="secondary" className={shared.topicFull}>
                  Só o dono e os administradores editam a equipe.
                </Text>
              )}
            </div>
          </SettingsTopic>

          {/* As duas versões da marca (2026-12-10, a pedido): o ícone quadrado, que já subia pela foto do perfil, e a
              logo horizontal, que os documentos levam no cabeçalho. Sem a horizontal, o documento segue com o ícone e
              o nome, e é isso que a prévia vazia mostra. */}
          <SettingsTopic title="Marca">
            <div className={shared.topicGrid}>
              <BrandMark
                label="Ícone"
                hint="Quadrado, vai no avatar, no menu e na aba da vitrine."
                preview={<Avatar name={name} src={images.logo ?? undefined} seed={team.id} size="lg" shape="rounded" />}
                actions={markActions("logo", "o ícone")}
              />
              <BrandMark
                label="Logo horizontal"
                hint="O símbolo com o nome, vai no cabeçalho do orçamento. SVG ou PNG com fundo transparente, sem corte."
                wide
                preview={
                  images.horizontal ? (
                    <StoredImage src={images.horizontal} alt={`Logo horizontal de ${name}`} width={0} height={0} sizes="16rem" className={own.horizontalLogo} />
                  ) : (
                    <span className={own.markFallback}>
                      <Avatar name={name} src={images.logo ?? undefined} seed={team.id} size="sm" shape="rounded" />
                      <Text as="span" variant="headline" weight="semibold" truncate>
                        {name}
                      </Text>
                    </span>
                  )
                }
                actions={markActions("horizontal", "a logo horizontal")}
              />
            </div>
          </SettingsTopic>

          <SettingsTopic title="Detalhes">
            <dl className={shared.topicGrid}>
              <SettingsFact label="Identificador">{team.slug}</SettingsFact>
              <SettingsFact label="Seu acesso">
                <Badge tone={access.tone} size="sm" icon={<access.icon />}>
                  {roleLabels[viewer.role]}
                </Badge>
              </SettingsFact>
              <SettingsFact label="Pessoas">{members.length}</SettingsFact>
              <SettingsFact label="Convites pendentes">{invites.length}</SettingsFact>
            </dl>
          </SettingsTopic>

          <SettingsTopic
            title="Pessoas"
            aside={
              <Button href="/configuracoes/equipe" variant="ghost" size="sm" radius="md" iconEnd={<ArrowRightIcon />}>
                Gerenciar membros
              </Button>
            }
          >
            <ul className={own.people} aria-label="Pessoas da equipe">
              {members.map((member) => {
                const badge = roleBadges[member.role];
                return (
                  <li key={member.userId} className={own.person}>
                    <Avatar name={member.name ?? member.email ?? "?"} src={member.avatarUrl ?? undefined} seed={member.email ?? member.userId} size="sm" />
                    <span className={own.personText}>
                      <Text as="span" variant="subheadline" weight="medium" truncate>
                        {member.name ?? member.email ?? "Sem nome"}
                      </Text>
                      {member.headline && (
                        <Text as="span" variant="caption1" tone="secondary" truncate>
                          {member.headline}
                        </Text>
                      )}
                    </span>
                    <Badge tone={badge.tone} size="sm" icon={<badge.icon />}>
                      {roleLabels[member.role]}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </SettingsTopic>
        </div>
      </form>

      <ImageCropDialog
        file={cropping?.file ?? null}
        title={cropping?.kind === "banner" ? "Ajustar capa" : "Ajustar ícone"}
        aspect={cropping?.aspect ?? 1}
        shape={cropping?.kind === "logo" ? "circle" : "rect"}
        outputWidth={cropping?.kind === "banner" ? 2048 : 1024}
        onCancel={() => setCropping(null)}
        onConfirm={(file) => {
          const kind = cropping?.kind;
          setCropping(null);
          if (kind) void pick(kind, file);
        }}
      />

      <ConfirmDialog
        open={Boolean(removal)}
        title={removal?.title ?? ""}
        description={removal?.description ?? ""}
        confirmLabel="Remover"
        pendingLabel="Removendo"
        pending={removing?.pending}
        onClose={() => setRemoving((current) => (current?.pending ? current : null))}
        onConfirm={() => void remove()}
      />
    </SettingsPage>
  );
}
