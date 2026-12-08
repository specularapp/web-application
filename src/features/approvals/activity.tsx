import { ArrowsClockwiseIcon, CheckIcon, LightbulbIcon, PaperPlaneTiltIcon, PlusIcon, XIcon } from "@/components/ui/icon";
import type { ActivityItem } from "@/components/ui/activity-log";
import type { ApprovalComment, ApprovalDecision, ApprovalVersion } from "./summary";

type Team = { name: string; logoUrl?: string | null };

const decisionPhrase: Record<ApprovalDecision["type"], { verb: string; icon: ActivityItem["icon"]; hue: string }> = {
  approved: { verb: "aprovou", icon: CheckIcon, hue: "green" },
  changes_requested: { verb: "pediu ajustes na", icon: ArrowsClockwiseIcon, hue: "orange" },
  rejected: { verb: "recusou", icon: XIcon, hue: "red" },
};

/**
 * O registro de uma aprovação, do mais novo para o mais antigo (2026-12-07): a abertura, cada versão enviada pela
 * equipe com as notas, a resposta do cliente a cada versão e cada sugestão. É a mesma lista na página do cliente e na
 * da equipe; a equipe entra com o nome e a logo quando quem monta sabe quais são.
 */
export function approvalActivity({ team, createdAt, versions, comments }: { team?: Team; createdAt?: string; versions: readonly ApprovalVersion[]; comments: readonly ApprovalComment[] }): ActivityItem[] {
  const teamAuthor = team ? { name: team.name, avatarUrl: team.logoUrl } : undefined;
  const who = team ? <b>{team.name}</b> : <b>A equipe</b>;
  const numberOf = new Map(versions.map((version) => [version.id, version.number]));
  const items: ActivityItem[] = [];

  if (createdAt) items.push({ id: "created", at: createdAt, icon: PlusIcon, hue: "gray", author: teamAuthor, message: <>{who} abriu a aprovação</> });

  for (const version of versions) {
    items.push({
      id: `version-${version.id}`,
      at: version.createdAt,
      icon: PaperPlaneTiltIcon,
      hue: "blue",
      author: teamAuthor,
      message: (
        <>
          {who} enviou a <b>versão {version.number}</b>, {version.title}
        </>
      ),
      quote: version.notes || undefined,
    });
    if (version.decision) {
      const phrase = decisionPhrase[version.decision.type];
      const name = version.decision.respondentName ?? "O cliente";
      items.push({
        id: `decision-${version.id}`,
        at: version.decision.createdAt,
        icon: phrase.icon,
        hue: phrase.hue,
        author: { name },
        message: (
          <>
            <b>{name}</b> {phrase.verb} <b>versão {version.number}</b>
          </>
        ),
        quote: version.decision.feedback || undefined,
      });
    }
  }

  for (const comment of comments) {
    const name = comment.authorName ?? "O cliente";
    const number = comment.versionId ? numberOf.get(comment.versionId) : undefined;
    items.push({
      id: `comment-${comment.id}`,
      at: comment.createdAt,
      icon: LightbulbIcon,
      hue: "purple",
      author: { name },
      message: (
        <>
          <b>{name}</b> sugeriu{number ? <> na <b>versão {number}</b></> : null}
        </>
      ),
      quote: comment.body,
    });
  }

  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}
