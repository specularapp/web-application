"use client";

import { HeaderAction, HeaderSlot } from "@/components/layout/app-header";
import { MegaphoneIcon } from "@/components/ui/icon";

/* O botão Transmissão no topo da caixa do WhatsApp (2026-12-09). Fica no cliente porque o ícone é função, e função não
   atravessa de Server Component para Client Component. */
export function BroadcastHeaderAction() {
  return (
    <HeaderSlot>
      <HeaderAction label="Transmissão" icon={MegaphoneIcon} href="/whatsapp/transmissoes?nova=1" />
    </HeaderSlot>
  );
}
