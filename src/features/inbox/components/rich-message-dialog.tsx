"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { CurrencyCircleDollarIcon, LinkIcon, PaperPlaneTiltIcon, type Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { WhatsAppMockup, type MockSender } from "@/components/ui/message-mockup";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { pixKeyTypes, richLimits, type RichKind, type RichMessage } from "@/features/channels/rich";
import type { SavedPixKey } from "@/features/finance/accounts";
import { onlyDigits } from "@/lib/masks";
import { pixCopyPaste, type PixKeyType } from "@/lib/pix";
import frame from "./conversation-dialog.module.css";
import { PixMessageCard } from "./pix-message-card";
import styles from "./rich-message-dialog.module.css";

/* Os glifos de contorno da lista do anexar, no mesmo traço dos outros itens (2026-12-14, a pedido: "a opção de Pix
   padronizada na lista"): a logo cheia do Pix destoava do resto. */
export const richKindMeta: Record<RichKind, { label: string; hint: string; icon: Icon }> = {
  pix: { label: "Pix", hint: "Cobrança com o código copia e cola", icon: CurrencyCircleDollarIcon },
  link: { label: "Botão com link", hint: "Uma mensagem com um botão que abre o endereço", icon: LinkIcon },
};

/* O valor do seletor para digitar uma chave que não está salva. */
const OTHER_KEY = "outra";

const keyLabels: Record<PixKeyType, string> = { CPF: "CPF", CNPJ: "CNPJ", EMAIL: "E-mail", PHONE: "Telefone", EVP: "Chave aleatória" };

export type RichMessageDialogProps = {
  kind: RichKind | null;
  channel: "whatsapp" | "instagram" | "messenger";
  channelName: string;
  contactName: string;
  /** Quem manda, como o contato vê: o nome e a logo da equipe, para a prévia. */
  sender?: MockSender;
  sending: boolean;
  /** As chaves salvas nas contas bancárias: a primeira já vem escolhida e preenche chave, quem recebe e cidade. */
  pixKeys?: SavedPixKey[];
  onClose: () => void;
  onSend: (message: RichMessage) => void;
};

/**
 * A janela do Pix e do botão com link (2026-12-14), no desenho da janela de mensagens interativas do ERP da Leange: o que
 * se preenche à esquerda e, no WhatsApp, "Como o contato vê" à direita, com o celular da casa; no Pix, o cartão verde
 * e o QR Code com o copia e cola.
 */
export function RichMessageDialog({ kind, onClose, ...props }: RichMessageDialogProps) {
  const meta = kind ? richKindMeta[kind] : null;
  const preview = props.channel === "whatsapp";
  return (
    <Dialog open={kind !== null} onClose={() => !props.sending && onClose()} label={meta?.label ?? "Mensagem"} size={preview ? "lg" : "md"} surface="solid" className={frame.dialog}>
      {kind && meta && <RichForm key={kind} kind={kind} onClose={onClose} preview={preview} {...props} />}
    </Dialog>
  );
}

function RichForm({ kind, channelName, contactName, sender, sending, pixKeys = [], preview, onClose, onSend }: Omit<RichMessageDialogProps, "kind"> & { kind: RichKind; preview: boolean }) {
  const meta = richKindMeta[kind];
  const firstName = contactName.split(" ")[0] || contactName;

  const [text, setText] = useState("");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("https://");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const fromSaved = (saved: SavedPixKey | undefined) => (saved ? { key: saved.key, keyType: saved.type, merchantName: saved.holder, merchantCity: saved.city } : { key: "", keyType: "EVP" as PixKeyType, merchantName: "", merchantCity: "" });
  const [savedId, setSavedId] = useState(pixKeys[0]?.id ?? OTHER_KEY);
  const [pix, setPix] = useState<{ key: string; keyType: PixKeyType; merchantName: string; merchantCity: string }>(() => fromSaved(pixKeys[0]));
  const typing = savedId === OTHER_KEY;
  const [code, setCode] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cents = Number(amount) || 0;
  /* O código da prévia: o do banco, quando colado, ou o gerado pela chave; o que sai leva o identificador da mensagem. */
  const ready = cents > 0 && pix.key.trim().length >= 3 && pix.merchantName.trim().length >= 2 && pix.merchantCity.trim().length >= 2;
  const previewCode = kind !== "pix" ? null : code.trim() || (ready ? pixCopyPaste({ key: pix.key, keyType: pix.keyType, amount: cents, merchantName: pix.merchantName, merchantCity: pix.merchantCity, description }) : null);

  useEffect(() => {
    let alive = true;
    if (!previewCode) {
      const timer = window.setTimeout(() => alive && setQr(null), 0);
      return () => {
        alive = false;
        window.clearTimeout(timer);
      };
    }
    void QRCode.toDataURL(previewCode, { margin: 1, width: 360, errorCorrectionLevel: "M" })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [previewCode]);

  const build = (): RichMessage | string => {
    if (kind === "pix") {
      if (cents <= 0) return "Informe o valor.";
      if (pix.key.trim().length < 3) return "Informe a chave Pix.";
      if (pix.merchantName.trim().length < 2) return "Informe quem recebe.";
      if (pix.merchantCity.trim().length < 2) return "Informe a cidade de quem recebe.";
      return { type: "pix", amount: cents, description: description.trim(), key: pix.key.trim(), keyType: pix.keyType, merchantName: pix.merchantName.trim(), merchantCity: pix.merchantCity.trim(), ...(code.trim() ? { code: code.trim() } : {}) };
    }
    if (!text.trim()) return "Escreva a mensagem.";
    if (!label.trim()) return "Escreva o texto do botão.";
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/.test(url.trim())) return "Informe um endereço que começa com https://";
    return { type: "link", text: text.trim(), label: label.trim(), url: url.trim() };
  };

  const submit = () => {
    const built = build();
    if (typeof built === "string") return setError(built);
    setError(null);
    onSend(built);
  };

  const Glyph = meta.icon;
  const value = (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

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

      <div className={styles.layout} data-preview={preview || undefined}>
        <div className={frame.body}>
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
              {pixKeys.length > 0 && (
                <Field label="Chave Pix" required>
                  <Select
                    label="Chave Pix salva"
                    value={savedId}
                    onChange={(next) => {
                      setSavedId(next);
                      setPix(next === OTHER_KEY ? fromSaved(undefined) : fromSaved(pixKeys.find((entry) => entry.id === next)));
                    }}
                    options={[
                      ...pixKeys.map((entry) => ({ value: entry.id, label: `${entry.accountName}, ${keyLabels[entry.type]} ${entry.key}` })),
                      { value: OTHER_KEY, label: "Digitar outra chave" },
                    ]}
                  />
                </Field>
              )}
              {typing && (
              <>
              <div className={frame.pair}>
                <Field label="Tipo da chave" required>
                  <Select label="Tipo da chave" value={pix.keyType} onChange={(next) => setPix({ ...pix, keyType: next as PixKeyType })} options={pixKeyTypes.map((entry) => ({ value: entry, label: keyLabels[entry] }))} />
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
              </>
              )}
              <Field label="Código do banco">
                <Textarea rows={2} value={code} maxLength={512} placeholder="Opcional: o Pix copia e cola dinâmico gerado pelo banco, para a baixa automática" onChange={(change) => setCode(change.target.value)} />
              </Field>
              <p className={frame.note}>
                {preview
                  ? "Sai como pedido com Pix no WhatsApp, com o botão de copiar o código. Se a conta não estiver habilitada para pagamentos, sai como texto com o código copia e cola."
                  : "Sai como texto com o código copia e cola."}{" "}
                Sem o código do banco, o Specular gera o código pela chave, e a confirmação do pagamento é com você.
              </p>
            </>
          )}

          {kind === "link" && (
            <>
              <Field label="Mensagem" required>
                <Textarea rows={4} value={text} maxLength={richLimits.body} placeholder="Veja o portfólio com as obras parecidas com a sua" onChange={(change) => setText(change.target.value)} />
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

          {error && (
            <p className={frame.error} role="alert">
              {error}
            </p>
          )}
        </div>

        {preview && (
          <aside className={styles.preview} aria-label="Prévia no WhatsApp">
            <span className={styles.previewTitle}>Como o contato vê</span>
            <WhatsAppMockup
              sender={sender ?? { name: "Sua empresa" }}
              messages={[
                kind === "pix"
                  ? {
                      day: "Hoje",
                      time: "09:30",
                      text: `Pix de ${value}`,
                      /* O cartão do Pix e, logo embaixo, o QR Code com o copia e cola, dentro do celular (2026-12-14, a
                         pedido: "o QR Code deixe dentro do mockup do celular também"). */
                      custom: (
                        <span className={styles.phonePix}>
                          <PixMessageCard amount={cents} time="09:30" />
                          <span className={styles.qrCard}>
                            {qr ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={qr} alt={`QR Code do Pix de ${value}`} className={styles.qr} />
                            ) : (
                              <span className={styles.qrEmpty}>O QR Code aparece com o valor, a chave, quem recebe e a cidade.</span>
                            )}
                            {previewCode && <code className={styles.code}>{previewCode}</code>}
                          </span>
                        </span>
                      ),
                    }
                  : { day: "Hoje", time: "09:30", text: text.trim() || "A mensagem aparece aqui enquanto você escreve.", buttons: [{ text: label.trim() || "Texto do botão", kind: "link" }] },
              ]}
            />
          </aside>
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
