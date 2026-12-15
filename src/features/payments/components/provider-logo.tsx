import { paymentProviders, type PaymentProvider } from "../providers";
import styles from "./payments-settings.module.css";

/** A logo oficial do provedor no quadrinho claro com borda, como os bancos sem fundo; a de nome escrito, mais comprida. */
export function ProviderLogo({ provider }: { provider: PaymentProvider }) {
  const meta = paymentProviders[provider];
  return (
    <span className={styles.logo} data-wordmark={meta.wordmark || undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={meta.logo} alt="" loading="lazy" decoding="async" />
    </span>
  );
}
