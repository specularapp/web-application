import { cookies } from "next/headers";
import { WELCOME_COOKIE } from "../welcome";
import { WelcomeSplash } from "./welcome-splash";

/** Lê no servidor se a pessoa acabou de entrar, para a abertura já vir no HTML, sem o painel piscar antes. */
export async function WelcomeGate() {
  const store = await cookies();
  return store.get(WELCOME_COOKIE)?.value === "1" ? <WelcomeSplash /> : null;
}
