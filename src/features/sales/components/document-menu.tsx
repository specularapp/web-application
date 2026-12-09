"use client";

import { DropdownMenu, type DropdownSection } from "@/components/ui/dropdown-menu";
import { ArrowSquareOutIcon } from "@/components/ui/icon";
import { documentActions, type DocumentActionId, type DocumentKind } from "../kinds";
import type { SalesDocument } from "../types";

export type DocumentMenuProps = {
  kind: DocumentKind;
  document: SalesDocument;
  onOpen: () => void;
  onAction: (action: DocumentActionId) => void;
};

/* O leque de um documento, na tabela e no cartão: abrir a ficha e o que a situação dele permite fazer agora. */
export function DocumentMenu({ kind, document, onOpen, onAction }: DocumentMenuProps) {
  const actions = documentActions(document);
  const sections: DropdownSection[] = [
    { id: "abrir", items: [{ id: "abrir", label: `Abrir ${kind.singular}`, icon: ArrowSquareOutIcon, onSelect: onOpen }] },
    ...(actions.length > 0
      ? [{ id: "acoes", items: actions.map((action) => ({ id: action.id, label: action.label, icon: action.icon, tone: action.tone, onSelect: () => onAction(action.id) })) }]
      : []),
  ];
  return <DropdownMenu label={`Ações de ${document.number}`} triggerLabel={`Abrir ações de ${document.number}`} sections={sections} size="sm" searchable={false} />;
}
