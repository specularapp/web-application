/*
 * O HTML do e-mail entrando na tela. O aplicativo roda sob uma política de conteúdo que recusa estilo em linha
 * escrito em HTML, e o e-mail é feito justamente de estilo em linha: por isso ele nunca é injetado como texto.
 * O HTML é lido num documento inerte, limpo, e os nós entram prontos, com o estilo de cada um aplicado pelo
 * CSSOM, que a política aceita. A limpeza tira os elementos que executam ou carregam algo por conta própria,
 * todo atributo de evento e os endereços `javascript:`, porque o e-mail aceita HTML próprio (o bloco de
 * código) e o editor o desenha dentro do aplicativo.
 */

const BLOCKED = "script, iframe, object, embed, form, input, button, textarea, select, link, meta, base, svg, math, template, noscript";

const URL_ATTRIBUTES = new Set(["href", "src", "action", "formaction", "xlink:href", "poster", "background"]);

const STASH = "data-em-style";

const safeUrl = (value: string) => /^(https?:|mailto:|tel:|data:image\/(png|jpeg|gif|webp);|#|\/|\{\{)/i.test(value.trim()) || value.trim() === "";

function clean(root: ParentNode) {
  root.querySelectorAll(BLOCKED).forEach((node) => node.remove());
  root.querySelectorAll("*").forEach((node) => {
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith("on") || name === "srcdoc" || name === "srcset") node.removeAttribute(attribute.name);
      else if (URL_ATTRIBUTES.has(name) && !safeUrl(attribute.value)) node.removeAttribute(attribute.name);
      else if (name === "style" && /url\s*\(|expression\s*\(|@import/i.test(attribute.value)) node.removeAttribute(attribute.name);
    }
  });
}

/* A folha de estilo sai do texto antes da leitura: até num documento inerte o navegador confere a política de
   conteúdo ao encontrar um `<style>`, e cada leitura deixaria um aviso no console. */
function splitStyles(html: string) {
  const sheets: string[] = [];
  const markup = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_, css: string) => {
    sheets.push(css);
    return "";
  });
  return { markup, css: sheets.join("\n") };
}

/** Leva os nós de um documento inerte para o de destino, com o estilo em linha de cada um aplicado pelo CSSOM. */
function adopt(source: ParentNode & Node, target: Document) {
  const styles: string[] = [];
  source.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
    node.setAttribute(STASH, String(styles.push(node.getAttribute("style") ?? "") - 1));
    node.removeAttribute("style");
  });
  const fragment = target.createDocumentFragment();
  source.childNodes.forEach((child) => fragment.append(target.importNode(child, true)));
  fragment.querySelectorAll<HTMLElement>(`[${STASH}]`).forEach((node) => {
    node.style.cssText = styles[Number(node.getAttribute(STASH))] ?? "";
    node.removeAttribute(STASH);
  });
  return fragment;
}

/** Um trecho de e-mail (um bloco) dentro de um elemento do aplicativo, limpo e sem a folha de estilo dele. */
export function mountEmailMarkup(container: HTMLElement, html: string) {
  const parsed = new DOMParser().parseFromString(`<body>${splitStyles(html).markup}</body>`, "text/html");
  clean(parsed.body);
  container.replaceChildren(adopt(parsed.body, container.ownerDocument));
}

/** O e-mail inteiro dentro do documento de um quadro isolado: o corpo, o estilo do corpo e a folha do e-mail. */
export function mountEmailDocument(frame: Document, html: string) {
  const view = frame.defaultView;
  if (!view) return;
  const { markup, css } = splitStyles(html);
  const parsed = new DOMParser().parseFromString(markup, "text/html");
  clean(parsed.body);
  const bodyStyle = parsed.body.getAttribute("style") ?? "";
  frame.body.replaceChildren(adopt(parsed.body, frame));
  frame.body.style.cssText = bodyStyle;
  frame.documentElement.lang = "pt-BR";
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(css);
  frame.adoptedStyleSheets = [sheet];
}
