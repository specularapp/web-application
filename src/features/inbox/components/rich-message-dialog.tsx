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
import { bankOf, formatPixKey, pixKeyMasks, type SavedPixKey } from "@/features/finance/accounts";
import { AccountMark } from "@/features/finance/components/account-mark";
import { ProviderLogo } from "@/features/payments/components/provider-logo";
import { BrandIcon } from "@/components/ui/brand-icon";
import { ofProvider, paymentProviders, providerName, type PaymentProvider } from "@/features/payments/providers";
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

const keyPlaceholders: Record<PixKeyType, string> = { CPF: "000.000.000-00", CNPJ: "00.000.000/0000-00", EMAIL: "financeiro@empresa.com.br", PHONE: "(11) 99999-9999", EVP: "A chave aleatória do banco" };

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
  /** As contas de recebimento conectadas (2026-12-15): geram o Pix (Mercado Pago) e o link de pagamento. */
  providers?: PaymentProvider[];
  /** O e-mail do contato, que o Pix do Mercado Pago pede. */
  contactEmail?: string;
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

function RichForm({ kind, channelName, contactName, sender, sending, pixKeys = [], providers = [], contactEmail = "", preview, onClose, onSend }: Omit<RichMessageDialogProps, "kind"> & { kind: RichKind; preview: boolean }) {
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
  const pixProviders = providers.filter((entry) => paymentProviders[entry].makes.pix);
  /* De onde sai a cobrança: a chave Pix (ou o endereço digitado, no link) ou uma conta de recebimento conectada. */
  const [source, setSource] = useState<"manual" | PaymentProvider>("manual");
  const [payerEmail, setPayerEmail] = useState(contactEmail);
  const generated = source !== "manual";
  const typing = savedId === OTHER_KEY && !generated;
  const [code, setCode] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cents = Number(amount) || 0;
  /* O código da prévia: o do banco, quando colado, ou o gerado pela chave; o que sai leva o identificador da mensagem. */
  const ready = cents > 0 && pix.key.trim().length >= 3 && pix.merchantName.trim().length >= 2 && pix.merchantCity.trim().length >= 2;
  const previewCode = kind !== "pix" || source !== "manual" ? null : code.trim() || (ready ? pixCopyPaste({ key: pix.key, keyType: pix.keyType, amount: cents, merchantName: pix.merchantName, merchantCity: pix.merchantCity, description }) : null);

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
    if (kind === "pix" && source !== "manual") {
      if (cents < 100) return "O valor mínimo é R$ 1,00.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payerEmail.trim())) return `O Pix ${ofProvider(source)} pede o e-mail de quem paga.`;
      return { type: "pix", amount: cents, description: description.trim(), key: "", keyType: "EVP", merchantName: "", merchantCity: "", provider: source, payerEmail: payerEmail.trim() };
    }
    if (kind === "pix") {
      if (cents <= 0) return "Informe o valor.";
      if (pix.key.trim().length < 3) return "Informe a chave Pix.";
      if (pix.merchantName.trim().length < 2) return "Informe quem recebe.";
      if (pix.merchantCity.trim().length < 2) return "Informe a cidade de quem recebe.";
      return { type: "pix", amount: cents, description: description.trim(), key: pix.key.trim(), keyType: pix.keyType, merchantName: pix.merchantName.trim(), merchantCity: pix.merchantCity.trim(), ...(code.trim() ? { code: code.trim() } : {}) };
    }
    if (!text.trim()) return "Escreva a mensagem.";
    if (!label.trim()) return "Escreva o texto do botão.";
    if (source !== "manual") {
      if (cents < 100) return "O valor mínimo é R$ 1,00.";
      return { type: "link", text: text.trim(), label: label.trim(), url: "", payment: { provider: source, amount: cents } };
    }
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
              {pixProviders.length > 0 && (
                <Field label="Gerar com" required>
                  <Select
                    label="Gerar o Pix com"
                    value={source}
                    onChange={(next) => setSource(next as "manual" | PaymentProvider)}
                    options={[{ value: "manual", label: "Chave Pix da conta", media: <BrandIcon name="pix" color className={styles.optionLogo} /> }, ...pixProviders.map((entry) => ({ value: entry, label: paymentProviders[entry].label, media: <ProviderLogo provider={entry} /> }))]}
                  />
                </Field>
              )}
              {generated && (
                <Field label="E-mail de quem paga" required>
                  <Input type="email" value={payerEmail} maxLength={160} placeholder="cliente@email.com" onChange={(change) => setPayerEmail(change.target.value)} />
                </Field>
              )}
              {!generated && pixKeys.length > 0 && (
                <Field label="Chave Pix" required>
                  <Select
                    label="Chave Pix salva"
                    value={savedId}
                    onChange={(next) => {
                      setSavedId(next);
                      setPix(next === OTHER_KEY ? fromSaved(undefined) : fromSaved(pixKeys.find((entry) => entry.id === next)));
                    }}
                    options={[
                      ...pixKeys.map((entry) => ({ value: entry.id, label: entry.accountName, caption: `${keyLabels[entry.type]} ${formatPixKey(entry.type, entry.key)}`, media: <AccountMark account={{ bank: entry.bank, kind: "checking", hue: bankOf(entry.bank)?.hue ?? "gray" }} /> })),
                      { value: OTHER_KEY, label: "Digitar outra chave" },
                    ]}
                  />
                </Field>
              )}
              {typing && (
              <>
              <div className={frame.pair}>
                <Field label="Tipo da chave" required>
                  <Select label="Tipo da chave" value={pix.keyType} onChange={(next) => setPix({ ...pix, keyType: next as PixKeyType, key: "" })} options={pixKeyTypes.map((entry) => ({ value: entry, label: keyLabels[entry] }))} />
                </Field>
                <Field label="Chave Pix" required>
                  {pixKeyMasks[pix.keyType] ? (
                    <Input key={pix.keyType} type="text" mask={pixKeyMasks[pix.keyType]} value={pix.key} placeholder={keyPlaceholders[pix.keyType]} onChange={(change) => setPix({ ...pix, key: onlyDigits(change.target.value) })} />
                  ) : (
                    <Input key={pix.keyType} type={pix.keyType === "EMAIL" ? "email" : "text"} value={pix.key} maxLength={77} placeholder={keyPlaceholders[pix.keyType]} onChange={(change) => setPix({ ...pix, key: pix.keyType === "EMAIL" ? change.target.value.replace(/\s/g, "").toLowerCase() : change.target.value.trim() })} />
                  )}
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
              {!generated && (
                <Field label="Código do banco">
                  <Textarea rows={2} value={code} maxLength={512} placeholder="Opcional: o Pix copia e cola dinâmico gerado pelo banco, para a baixa automática" onChange={(change) => setCode(change.target.value)} />
                </Field>
              )}
              <p className={frame.note}>
                {generated
                  ? `${providerName(source, true)} gera o Pix na sua conta, e o código copia e cola e o QR Code saem para o contato. O cartão de Pix do WhatsApp, com o botão de copiar, precisa da chave: escolha "Chave Pix da conta" para ele.`
                  : preview
                  ? "Sai como pedido com Pix no WhatsApp, com o botão de copiar o código. Se a conta não estiver habilitada para pagamentos, sai como texto com o código copia e cola."
                  : "Sai como texto com o código copia e cola."}{" "}
                {!generated && " Sem o código do banco, o Specular gera o código pela chave, e a confirmação do pagamento é com você."}
              </p>
            </>
          )}

          {kind === "link" && (
            <>
              {providers.length > 0 && (
                <Field label="Link" required>
                  <Select
                    label="De onde vem o link"
                    value={source}
                    onChange={(next) => {
                      setSource(next as "manual" | PaymentProvider);
                      if (next !== "manual" && !label.trim()) setLabel("Pagar agora");
                    }}
                    options={[{ value: "manual", label: "Endereço digitado", media: <LinkIcon className={styles.optionLogo} /> }, ...providers.map((entry) => ({ value: entry, label: `Link de pagamento ${paymentProviders[entry].label}`, media: <ProviderLogo provider={entry} /> }))]}
                  />
                </Field>
              )}
              <Field label="Mensagem" required>
                <Textarea rows={4} value={text} maxLength={richLimits.body} placeholder="Veja o portfólio com as obras parecidas com a sua" onChange={(change) => setText(change.target.value)} />
              </Field>
              <div className={frame.pair}>
                <Field label="Texto do botão" required>
                  <Input value={label} maxLength={richLimits.linkLabel} placeholder="Ver portfólio" onChange={(change) => setLabel(change.target.value)} />
                </Field>
                {generated ? (
                  <Field label="Valor" required>
                    <Input type="text" mask="currency" value={amount} placeholder="0,00" onChange={(change) => setAmount(onlyDigits(change.target.value))} />
                  </Field>
                ) : (
                  <Field label="Endereço" required>
                    <Input type="url" value={url} maxLength={2000} placeholder="https://" onChange={(change) => setUrl(change.target.value)} />
                  </Field>
                )}
              </div>
              {generated && <p className={frame.note}>{`${providerName(source, true)} cria o link de pagamento na sua conta, com Pix, cartão ou boleto, conforme o que a conta aceita.`}</p>}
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
