"use client";

import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { ArrowSquareOutIcon } from "@/components/ui/icon";
import type { DocumentKind } from "../kinds";
import type { SalesDocument } from "../types";

export type DocumentMenuProps = {
  kind: DocumentKind;
  document: SalesDocument;
  onOpen: () => void;
  onStep: (to: SalesDocument["status"]) => void;
};

/* O leque de um documento, na tabela e no cartão: abrir a ficha e os passos que a situação dele permite. */
export function DocumentMenu({ kind, document, onOpen, onStep }: DocumentMenuProps) {
  const steps = kind.steps(document.status);
  const sections: DropdownSection[] = [
    { id: "abrir", items: [{ id: "abrir", label: `Abrir ${kind.singular}`, icon: ArrowSquareOutIcon, onSelect: onOpen }] },
    ...(steps.length > 0
      ? [{ id: "passos", items: steps.map((step) => ({ id: step.to, label: step.label, icon: step.icon, tone: step.tone, onSelect: () => onStep(step.to) })) }]
      : []),
  ];
  return <DropdownMenu label={`Ações de ${document.number}`} triggerLabel={`Abrir ações de ${document.number}`} sections={sections} size="sm" searchable={false} />;
}
