"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { AddressBookIcon, CrosshairIcon, LinkIcon, ListChecksIcon, MapPinIcon, PaperPlaneTiltIcon, PixLogoIcon, PlusIcon, XIcon, type Icon } from "@/components/ui/icon";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { pixKeyTypes, richLimits, type RichKind, type RichMessage } from "@/features/channels/rich";
import { onlyDigits } from "@/lib/masks";
import type { PixKeyType } from "@/lib/pix";
import frame from "./conversation-dialog.module.css";
import styles from "./rich-message-dialog.module.css";

export const richKindMeta: Record<RichKind, { label: string; hint: string; icon: Icon }> = {
  options: { label: "Enquete", hint: "Uma pergunta com opções para o contato tocar", icon: ListChecksIcon },
  pix: { label: "Pix", hint: "Cobrança com o código copia e cola", icon: PixLogoIcon },
  link: { label: "Botão com link", hint: "Uma mensagem com um botão que abre o endereço", icon: LinkIcon },
  location: { label: "Localização", hint: "Um ponto no mapa, como a obra ou a loja", icon: MapPinIcon },
  location_request: { label: "Pedir localização", hint: "O contato manda a dele com um toque", icon: CrosshairIcon },
  contact: { label: "Contato", hint: "O cartão de um contato para salvar", icon: AddressBookIcon },
};

const keyLabels: Record<PixKeyType, string> = { CPF: "CPF", CNPJ: "CNPJ", EMAIL: "E-mail", PHONE: "Telefone", EVP: "Chave aleatória" };

type PixMemory = { key: string; keyType: PixKeyType; merchantName: string; merchantCity: string };

export type RichMessageDialogProps = {
  kind: RichKind | null;
  channel: "whatsapp" | "instagram" | "messenger";
  channelName: string;
  contactName: string;
  sending: boolean;
  onClose: () => void;
  onSend: (message: RichMessage) => void;
};

/**
 * A janela das mensagens além do texto (2026-12-14, a pedido: "integre tudo do Meta, enviar enquete, pix etc."), uma por
 * tipo, no desenho das janelas de agendar e de orçamento da conversa. O que cada tipo pede segue as docs da Meta.
 */
export function RichMessageDialog({ kind, onClose, ...props }: RichMessageDialogProps) {
  const meta = kind ? richKindMeta[kind] : null;
  return (
    <Dialog open={kind !== null} onClose={() => !props.sending && onClose()} label={meta?.label ?? "Mensagem"} size="md" surface="solid" className={frame.dialog}>
      {kind && meta && <RichForm key={kind} kind={kind} onClose={onClose} {...props} />}
    </Dialog>
  );
}

function RichForm({ kind, channel, channelName, contactName, sending, onClose, onSend }: Omit<RichMessageDialogProps, "kind"> & { kind: RichKind }) {
  const meta = richKindMeta[kind];
  const firstName = contactName.split(" ")[0] || contactName;
  const maxOptions = channel === "whatsapp" ? richLimits.whatsappOptions : richLimits.instagramOptions;

  const [text, setText] = useState(kind === "location_request" ? `${firstName}, pode me mandar a sua localização?` : "");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("https://");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [pix, setPix] = useState<PixMemory>({ key: "", keyType: "EVP", merchantName: "", merchantCity: "" });
  const [code, setCode] = useState("");
  const [place, setPlace] = useState({ name: "", address: "", latitude: "", longitude: "" });
  const [locating, setLocating] = useState(false);
  const [person, setPerson] = useState({ name: "", phone: "", email: "", company: "" });
  const [error, setError] = useState<string | null>(null);

  const locate = () => {
    if (!navigator.geolocation) return setError("Este navegador não informa a localização.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        setPlace((current) => ({ ...current, latitude: position.coords.latitude.toFixed(6), longitude: position.coords.longitude.toFixed(6) }));
      },
      () => {
        setLocating(false);
        setError("Não deu para ler a sua localização. Informe a latitude e a longitude.");
      },
    );
  };

  const build = (): RichMessage | string => {
    switch (kind) {
      case "options": {
        const filled = options.map((option) => option.trim()).filter(Boolean);
        if (!text.trim()) return "Escreva a pergunta.";
        if (filled.length < 2) return "Dê ao menos duas opções.";
        if (new Set(filled.map((option) => option.toLowerCase())).size !== filled.length) return "As opções precisam ser diferentes.";
        return { type: "options", text: text.trim(), options: filled };
      }
      case "pix": {
        const cents = Number(amount) || 0;
        if (cents <= 0) return "Informe o valor.";
        if (pix.key.trim().length < 3) return "Informe a chave Pix.";
        if (pix.merchantName.trim().length < 2) return "Informe quem recebe.";
        if (pix.merchantCity.trim().length < 2) return "Informe a cidade de quem recebe.";
        return { type: "pix", amount: cents, description: description.trim(), key: pix.key.trim(), keyType: pix.keyType, merchantName: pix.merchantName.trim(), merchantCity: pix.merchantCity.trim(), ...(code.trim() ? { code: code.trim() } : {}) };
      }
      case "link":
        if (!text.trim()) return "Escreva a mensagem.";
        if (!label.trim()) return "Escreva o texto do botão.";
        if (!/^https?:\/\/[^\s.]+\.[^\s]+$/.test(url.trim())) return "Informe um endereço que começa com https://";
        return { type: "link", text: text.trim(), label: label.trim(), url: url.trim() };
      case "location": {
        const latitude = Number(place.latitude.replace(",", "."));
        const longitude = Number(place.longitude.replace(",", "."));
        if (!place.latitude || !Number.isFinite(latitude) || Math.abs(latitude) > 90) return "Informe a latitude.";
        if (!place.longitude || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return "Informe a longitude.";
        return { type: "location", latitude, longitude, ...(place.name.trim() ? { name: place.name.trim() } : {}), ...(place.address.trim() ? { address: place.address.trim() } : {}) };
      }
      case "location_request":
        if (!text.trim()) return "Escreva o pedido.";
        return { type: "location_request", text: text.trim() };
      case "contact":
        if (person.name.trim().length < 2) return "Informe o nome do contato.";
        return {
          type: "contact",
          name: person.name.trim(),
          ...(person.phone ? { phone: `+55${onlyDigits(person.phone)}` } : {}),
          ...(person.email.trim() ? { email: person.email.trim() } : {}),
          ...(person.company.trim() ? { company: person.company.trim() } : {}),
        };
    }
  };

  const submit = () => {
    const built = build();
    if (typeof built === "string") return setError(built);
    setError(null);
    onSend(built);
  };

  const Glyph = meta.icon;
  return (
    <>
      <DialogHeader
        title={meta.label}
        description={`${meta.hint}, para ${firstName} pelo ${channelName}`}
        before={
          <span className={styles.mark} aria-hidden="true">
            <Glyph />
          </span>
        }
        onClose={onClose}
        closeDisabled={sending}
      />

      <div className={frame.body}>
        {kind === "options" && (
          <>
            <Field label="Pergunta" required>
              <Textarea rows={2} value={text} maxLength={richLimits.body} placeholder="Qual horário fica melhor para a visita?" onChange={(change) => setText(change.target.value)} />
            </Field>
            <div className={frame.group}>
              <div className={frame.groupHead}>
                <span className={frame.groupLabel}>Opções</span>
                <span className={styles.hint}>{channel === "whatsapp" ? "Até 3 viram botões; mais que isso, uma lista" : "Botões de resposta rápida"}</span>
              </div>
              <ol className={styles.options}>
                {options.map((option, index) => (
                  <li key={index} className={styles.option}>
                    <span className={styles.optionIndex}>{index + 1}</span>
                    <Input value={option} maxLength={richLimits.option} placeholder={`Opção ${index + 1}`} aria-label={`Opção ${index + 1}`} onChange={(change) => setOptions((current) => current.map((entry, position) => (position === index ? change.target.value : entry)))} />
                    <IconButton label={`Tirar a opção ${index + 1}`} variant="ghost" size="sm" disabled={options.length <= 2} onClick={() => setOptions((current) => current.filter((_, position) => position !== index))}>
                      <XIcon />
                    </IconButton>
                  </li>
                ))}
              </ol>
              {options.length < maxOptions && (
                <div>
                  <Button variant="outline" size="sm" radius="md" iconStart={<PlusIcon />} onClick={() => setOptions((current) => [...current, ""])}>
                    Opção
                  </Button>
                </div>
              )}
              <p className={frame.note}>A resposta do contato chega na conversa como mensagem, com a opção que ele tocou. Nem o WhatsApp nem o Instagram têm enquete nativa pela API.</p>
            </div>
          </>
        )}

        {kind === "pix" && (
          <>
            <div className={frame.pair}>
              <Field label="Valor" required>
                <Input type="text" mask="currency" value={amount} placeholder="0,00" onChange={(change) => setAmount(onlyDigits(change.target.value))} />
              </Field>
              <Field label="Descrição">
                <Input value={description} maxLength={richLimits.pixDescription} placeholder="Sinal da obra" onChange={(change) => setDescription(change.target.value)} />
              </Field>
            </div>
            <div className={frame.pair}>
              <Field label="Tipo da chave" required>
                <Select label="Tipo da chave" value={pix.keyType} onChange={(value) => setPix({ ...pix, keyType: value as PixKeyType })} options={pixKeyTypes.map((value) => ({ value, label: keyLabels[value] }))} />
              </Field>
              <Field label="Chave Pix" required>
                <Input value={pix.key} maxLength={77} placeholder={pix.keyType === "EMAIL" ? "financeiro@empresa.com.br" : pix.keyType === "EVP" ? "A chave aleatória do banco" : "Só números"} onChange={(change) => setPix({ ...pix, key: change.target.value })} />
              </Field>
            </div>
            <div className={frame.pair}>
              <Field label="Quem recebe" required>
                <Input value={pix.merchantName} maxLength={richLimits.merchantName} placeholder="Nome da empresa" onChange={(change) => setPix({ ...pix, merchantName: change.target.value })} />
              </Field>
              <Field label="Cidade" required>
                <Input value={pix.merchantCity} maxLength={richLimits.merchantCity} placeholder="São Paulo" onChange={(change) => setPix({ ...pix, merchantCity: change.target.value })} />
              </Field>
            </div>
            <Field label="Código do banco">
              <Textarea rows={2} value={code} maxLength={512} placeholder="Opcional: o Pix copia e cola dinâmico gerado pelo banco, para a baixa automática" onChange={(change) => setCode(change.target.value)} />
            </Field>
            <p className={frame.note}>
              {channel === "whatsapp"
                ? "Sai como pedido com Pix no WhatsApp, com o botão de copiar o código. Se a conta não estiver habilitada para pagamentos, sai como texto com o código copia e cola."
                : "Sai como texto com o código copia e cola."}{" "}
              Sem o código do banco, o Specular gera o código pela chave, e a confirmação do pagamento é com você.
            </p>
          </>
        )}

        {kind === "link" && (
          <>
            <Field label="Mensagem" required>
              <Textarea rows={3} value={text} maxLength={richLimits.body} placeholder="Veja o portfólio com as obras parecidas com a sua" onChange={(change) => setText(change.target.value)} />
            </Field>
            <div className={frame.pair}>
              <Field label="Texto do botão" required>
                <Input value={label} maxLength={richLimits.linkLabel} placeholder="Ver portfólio" onChange={(change) => setLabel(change.target.value)} />
              </Field>
              <Field label="Endereço" required>
                <Input type="url" value={url} maxLength={2000} placeholder="https://" onChange={(change) => setUrl(change.target.value)} />
              </Field>
            </div>
          </>
        )}

        {kind === "location" && (
          <>
            <div className={frame.pair}>
              <Field label="Nome do lugar">
                <Input value={place.name} maxLength={100} placeholder="Obra da Rua das Flores" onChange={(change) => setPlace({ ...place, name: change.target.value })} />
              </Field>
              <Field label="Endereço">
                <Input value={place.address} maxLength={200} placeholder="Rua das Flores, 120" onChange={(change) => setPlace({ ...place, address: change.target.value })} />
              </Field>
            </div>
            <div className={frame.pair}>
              <Field label="Latitude" required>
                <Input inputMode="decimal" value={place.latitude} placeholder="-23.550520" onChange={(change) => setPlace({ ...place, latitude: change.target.value })} />
              </Field>
              <Field label="Longitude" required>
                <Input inputMode="decimal" value={place.longitude} placeholder="-46.633308" onChange={(change) => setPlace({ ...place, longitude: change.target.value })} />
              </Field>
            </div>
            <div>
              <Button variant="outline" size="sm" radius="md" iconStart={<CrosshairIcon />} loading={locating} onClick={locate}>
                Usar a minha localização
              </Button>
            </div>
          </>
        )}

        {kind === "location_request" && (
          <Field label="Pedido" required>
            <Textarea rows={3} value={text} maxLength={richLimits.body} onChange={(change) => setText(change.target.value)} />
          </Field>
        )}

        {kind === "contact" && (
          <>
            <div className={frame.pair}>
              <Field label="Nome" required>
                <Input value={person.name} maxLength={120} placeholder="Nome do contato" onChange={(change) => setPerson({ ...person, name: change.target.value })} />
              </Field>
              <Field label="Empresa">
                <Input value={person.company} maxLength={120} onChange={(change) => setPerson({ ...person, company: change.target.value })} />
              </Field>
            </div>
            <div className={frame.pair}>
              <Field label="Telefone">
                <Input mask="phone" value={person.phone} placeholder="(11) 99999-9999" onChange={(change) => setPerson({ ...person, phone: change.target.value })} />
              </Field>
              <Field label="E-mail">
                <Input type="email" value={person.email} maxLength={160} onChange={(change) => setPerson({ ...person, email: change.target.value })} />
              </Field>
            </div>
          </>
        )}

        {error && (
          <p className={frame.error} role="alert">
            {error}
          </p>
        )}
      </div>

      <DialogFooter mobile="always">
        <Button radius="md" iconStart={<PaperPlaneTiltIcon />} loading={sending} onClick={submit}>
          Enviar
        </Button>
      </DialogFooter>
    </>
  );
}
