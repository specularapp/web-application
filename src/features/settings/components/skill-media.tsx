import { BrandIcon } from "@/components/ui/brand-icon";
import { TagIcon } from "@/components/ui/icon";
import { skillOf } from "../skills";
import styles from "./skill-media.module.css";

/**
 * A logo real da ferramenta, o glifo da comportamental ou, fora do catálogo, a etiqueta: o mesmo desenho das
 * habilidades da página de conta, para o perfil de quem é da equipe mostrar igual.
 */
export function SkillMedia({ name }: { name: string }) {
  const skill = skillOf(name);
  if (skill?.logo) return <BrandIcon name={skill.logo} color={!skill.mono} className={styles.media} />;
  const Glyph = skill?.icon ?? TagIcon;
  return <Glyph aria-hidden="true" weight="duotone" className={styles.media} data-tone={skill ? "soft" : "other"} />;
}
