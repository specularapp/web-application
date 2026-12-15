"use client";

import { ArrowRightIcon } from "@/components/ui/icon";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/layout/logo";
import { useToast } from "@/components/providers/toast-provider";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { TextLink } from "@/components/ui/link";
import { acceptInviteAction } from "@/features/organizations/actions";
import styles from "./onboarding.module.css";
import { callAction } from "@/lib/action";

type AcceptInviteCardProps = {
  token: string;
  email: string | null;
  /** A equipe e quem convidou, com a foto (2026-12-14); nulo quando o link não vale mais. */
  invite?: { teamName: string; teamLogoUrl: string | null; inviterName: string | null; inviterAvatarUrl: string | null } | null;
};

export function AcceptInviteCard({ token, email, invite }: AcceptInviteCardProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [accepting, setAccepting] = useState(false);

  const accept = async () => {
    if (accepting) return;
    setAccepting(true);

    const result = await callAction(acceptInviteAction(token));
    if (!result.ok) {
      toast({ title: "Não foi possível aceitar", description: result.error, tone: "danger" });
      setAccepting(false);
      return;
    }

    router.push("/dashboard");
  };

  return (
    <main className={styles.overlay}>
      <div className={styles.shell}>
        <section className={styles.card}>
          <div className={styles.head}>
            <div className={styles.headText}>
              {invite && (
                <span className={styles.inviter}>
                  <Avatar name={invite.inviterName ?? invite.teamName} src={invite.inviterAvatarUrl ?? undefined} size="lg" shape="circle" />
                  <span className={styles.inviterTeam}>
                    <Avatar name={invite.teamName} src={invite.teamLogoUrl ?? undefined} size="xs" shape="rounded" />
                  </span>
                </span>
              )}
              <Text as="h1" variant="title2" weight="medium">
                {invite ? `${invite.inviterName ?? "Alguém da equipe"} convidou você para a ${invite.teamName}` : "Convite para um time"}
              </Text>
              <Text variant="subheadline" tone="secondary">
                Aceite para entrar no time e começar a trabalhar junto
                {email ? ` com a conta ${email}` : ""}.
              </Text>
            </div>
            <Logo variant="icon" height={28} label="" aria-hidden="true" />
          </div>

          <div className={styles.actions}>
            <Text variant="footnote" tone="secondary" className={styles.back}>
              Convite para outra pessoa?{" "}
              <TextLink href="/dashboard" tone="inherit" underline="always">
                Ir para o painel
              </TextLink>
            </Text>
            <Button size="lg" loading={accepting} iconEnd={<ArrowRightIcon />} onClick={() => void accept()}>
              {accepting ? "Entrando no time" : "Aceitar convite"}
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
