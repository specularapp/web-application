import type { ReactNode } from "react";
import { PageTransition } from "@/components/layout/page-transition";

/** A troca de tela desta área: a que sai some rápido e a que entra sobe e aparece (`PageTransition`). */
export default function Template({ children }: { children: ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
