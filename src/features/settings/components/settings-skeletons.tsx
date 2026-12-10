import { PageSkeleton, SkeletonCards, SkeletonTable, SkeletonToolbar } from "@/components/layout/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./settings-skeletons.module.css";

/**
 * Os esqueletos das telas de configurações que não são só uma tabela (2026-12-07, a pedido: "ajuste todos os
 * skeletons de todas as páginas"): a conta, com a capa de ponta a ponta, a foto, o nome e as partes do formulário; o
 * plano, com o cartão da assinatura e a tabela das faturas; e as notificações, com a caixa da lista.
 */

/** A conta (e o perfil da equipe, no mesmo desenho): a capa na largura toda, a foto sobre a borda dela, o nome, as
    tecnologias e as partes em duas colunas. */
export function AccountSkeleton({ label = "Carregando a sua conta" }: { label?: string }) {
  return (
    <PageSkeleton toolbar={false} bleed label={label}>
      <div className={styles.account}>
        <div className={styles.profile}>
          <Skeleton shape="rect" className={styles.cover} />
          <div className={styles.identity}>
            <Skeleton shape="circle" className={styles.photo} />
            <div className={styles.names}>
              <Skeleton width="11rem" height="1.25rem" />
              <Skeleton width="7rem" height="0.6875rem" />
            </div>
          </div>
          <div className={styles.pills}>
            {["4.5rem", "3.5rem", "3rem", "5rem", "5.5rem", "3.5rem", "4rem", "4.5rem"].map((width, index) => (
              <Skeleton key={index} shape="rect" className={styles.pill} width={width} />
            ))}
          </div>
        </div>
        {[4, 2].map((fields, part) => (
          <div key={part} className={styles.part}>
            <Skeleton width="7rem" height="1rem" />
            <div className={styles.fields}>
              {Array.from({ length: fields }, (_, field) => (
                <div key={field} className={styles.field} data-wide={part === 0 && field === 2 ? "" : undefined}>
                  <Skeleton width="4.5rem" height="0.625rem" />
                  <Skeleton shape="rect" height={part === 0 && field === 2 ? "4.5rem" : "2.25rem"} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}

/** O plano: o título, o cartão da assinatura com o preço e os quatro dados, e as faturas com a busca e a tabela, que no
    celular são cartões. */
export function PlanSkeleton() {
  return (
    <PageSkeleton toolbar={false} label="Carregando o plano">
      <div className={styles.plan}>
        <Skeleton width="6rem" height="1.125rem" />
        <div className={styles.box}>
          <div className={styles.row}>
            <Skeleton shape="rect" width="2rem" height="2rem" />
            <div className={styles.names} data-grow="">
              <Skeleton width="9rem" height="0.9375rem" />
              <Skeleton width="16rem" height="0.625rem" />
            </div>
            <Skeleton width="5rem" height="1.5rem" />
          </div>
          <Skeleton shape="rect" height="0.375rem" />
          <div className={styles.facts}>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className={styles.names}>
                <Skeleton width="4.5rem" height="0.5625rem" />
                <Skeleton width="7rem" height="0.875rem" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton width="5rem" height="1.125rem" />
        <SkeletonToolbar view />
        <SkeletonTable columns={[13, 11, 8, 8, 7, 7]} rows={6} />
        <div className={styles.mobileOnly}>
          <SkeletonCards count={4} />
        </div>
      </div>
    </PageSkeleton>
  );
}
