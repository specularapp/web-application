"use client";

import { CheckIcon, XIcon } from "@/components/ui/icon";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { useFloatingActionsRegistration } from "@/components/layout/floating-actions";
import { Topbar } from "@/components/layout/topbar";
import { useToast } from "@/components/providers/toast-provider";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import type { AiUsage } from "@/features/ai/summary";
import { MOBILE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { callAction } from "@/lib/action";
import { createApprovalAction } from "../actions";
import type { ApprovalProjectOption } from "../summary";
import { ApprovalVersionFields, emptyVersion, sendVersion, versionFilled, type VersionDraft } from "./approval-version-fields";
import styles from "./approval-page.module.css";

/**
 * A criação de uma aprovação em página própria (2026-12-07, a pedido: "a criação seguindo os mesmos princípios do
 * projeto"), na moldura do editor de projeto: Cancelar e Criar no topo da casa, e dois blocos de uma palavra separados
 * pelo fio de ponta a ponta. **Entrega**: o projeto, o que está sendo aprovado e o contexto. **Versão**: a primeira
 * versão, já com o endereço ou as imagens; sem nenhum dos dois a aprovação nasce vazia e a versão vem depois, na
 * página dela. Criada, a pessoa vai para a página da aprovação.
 */
export function ApprovalEditorScreen({ projects, ai }: { projects: ApprovalProjectOption[]; ai: AiUsage }) {
  const router = useRouter();
  const { toast } = useToast();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const [projectId, setProjectId] = useState<string | undefined>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [version, setVersion] = useState<VersionDraft>(() => emptyVersion("Versão inicial"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leave = () => router.push("/aprovacoes");

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    if (saving) return;
    if (!projectId) return setError("Escolha o projeto.");
    setSaving(true);
    setError(null);
    const created = await callAction(createApprovalAction({ projectId, title, description }));
    if (!created.ok) {
      setSaving(false);
      setError(created.error);
      return;
    }
    if (versionFilled(version)) {
      const sent = await sendVersion(created.id, version);
      if (!sent.ok) {
        /* A aprovação já existe: a pessoa segue para ela e envia a versão de lá, sem criar outra repetida. */
        toast({ title: "Aprovação criada sem a versão", description: sent.error, tone: "warning" });
        router.push(`/aprovacoes/${created.id}` as Route);
        return;
      }
    }
    toast({ title: "Aprovação criada", description: versionFilled(version) ? "O link do cliente já mostra a primeira versão." : "Envie a primeira versão quando a entrega estiver pronta.", tone: "success" });
    router.push(`/aprovacoes/${created.id}` as Route);
  };

  useFloatingActionsRegistration(mobile ? { primary: { label: saving ? "Criando" : "Criar", loading: saving, onClick: () => void save() }, cancel: { label: "Cancelar", onClick: leave } } : null);

  return (
    <div className={styles.screen}>
      <Topbar title="Nova aprovação" ai={ai} />
      {!mobile && (
        <HeaderSlot position="action">
          <HeaderAction variant="secondary" label="Cancelar" icon={XIcon} onClick={leave} />
          <HeaderAction label="Criar aprovação" icon={CheckIcon} loading={saving} onClick={() => void save()} />
        </HeaderSlot>
      )}

      <div className={styles.scroll}>
        <form className={styles.page} noValidate onSubmit={(event) => void save(event)} aria-label="Nova aprovação">
          <section className={styles.section} aria-labelledby="approval-delivery">
            <div className={styles.sectionHead}>
              <Text as="h3" id="approval-delivery" variant="subheadline" weight="semibold">
                Entrega
              </Text>
            </div>
            <div className={styles.fields}>
              <div className={styles.pair}>
                <Field label="Projeto" required>
                  <Select
                    label="Projeto da aprovação"
                    searchable
                    searchPlaceholder="Buscar projeto"
                    placeholder="Escolha o projeto"
                    options={projects.map((project) => ({ value: project.id, label: project.name, caption: project.clientName ?? project.reference }))}
                    value={projectId}
                    disabled={saving}
                    onChange={(next) => {
                      setProjectId(next);
                      setError(null);
                    }}
                  />
                </Field>
                <Field label="O que será aprovado" required>
                  <Input value={title} maxLength={120} placeholder="Página inicial do site" disabled={saving} onChange={(event) => setTitle(event.target.value)} />
                </Field>
              </div>
              <Field label="Contexto">
                <Textarea value={description} rows={3} maxLength={1200} placeholder="O que o cliente deve conferir" disabled={saving} onChange={(event) => setDescription(event.target.value)} />
              </Field>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="approval-version">
            <div className={styles.sectionHead}>
              <Text as="h3" id="approval-version" variant="subheadline" weight="semibold">
                Versão
              </Text>
            </div>
            <ApprovalVersionFields value={version} disabled={saving} onChange={setVersion} />
            {error && (
              <Text variant="footnote" tone="danger" role="alert" className={styles.alert}>
                {error}
              </Text>
            )}
          </section>
        </form>
      </div>
    </div>
  );
}
