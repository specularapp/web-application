import { avatarHue } from "@/components/ui/avatar";
import { Profile } from "@/components/ui/profile";
import styles from "./team-brand.module.css";

export type TeamBrandOrganization = { name: string; logoUrl: string | null; bannerUrl?: string | null; website?: string | null };

const siteOf = (website?: string | null) => (website ? website.replace(/^https?:\/\//, "").replace(/\/$/, "") : undefined);

/**
 * A identidade da equipe no topo de uma página que o cliente abre (formulário, pesquisa): o perfil da casa, com o
 * banner de ponta a ponta, a logo redonda com o recorte e o nome e o site embaixo, tudo ao centro. A altura do
 * banner acompanha a largura de quem a hospeda, e não a da janela, para valer também dentro da moldura do celular.
 */
export function TeamBrand({ organization }: { organization: TeamBrandOrganization }) {
  return (
    <div className={styles.brand}>
      <Profile
        hue={avatarHue(organization.name)}
        cover={organization.bannerUrl ?? null}
        avatar={{ name: organization.name, src: organization.logoUrl ?? undefined, seed: organization.name }}
        photoShape="circle"
        photoBorder
        title={organization.name}
        subtitle={siteOf(organization.website)}
        subtitleTone="muted"
        statsLayout="aside"
        align="center"
      />
    </div>
  );
}
