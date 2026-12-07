const OPEN_EVENT = "specular:open-command-palette";

/** Pede a busca da casa de qualquer lugar: quem a desenha é o menu lateral, que guarda o estado dela. */
export function requestCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export function onCommandPaletteRequest(listener: () => void) {
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
