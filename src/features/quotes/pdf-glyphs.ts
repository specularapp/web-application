import {
  Calendar03Icon,
  Call02Icon,
  CheckmarkBadge01Icon,
  InternetIcon,
  Location01Icon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import type { IconData } from "@/components/ui/icon";

/**
 * Os desenhos que o documento em PDF precisa traçar à mão, porque lá não existe componente de ícone nem
 * máscara de imagem: os glifos da Hugeicons que a tela usa e as marcas dos meios de pagamento de
 * `public/brands`.
 *
 * Os glifos são traço numa caixa de 24, como na tela. Círculo e elipse viram caminho aqui, para o
 * renderizador ter um elemento só a percorrer. Cada marca traz a sua caixa, então o `viewBox` anda junto do
 * caminho. As marcas saem numa cor só, como na tela: lá o `BrandIcon` as pinta por máscara, o que também
 * joga fora a cor original.
 */

export type PdfStroke = { d: string; linecap?: "round" | "butt" | "square"; linejoin?: "round" | "miter" | "bevel" };

const LINECAPS = new Set(["round", "butt", "square"]);
const LINEJOINS = new Set(["round", "miter", "bevel"]);

function arc(cx: number, cy: number, rx: number, ry: number) {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
}

function strokes(data: IconData): readonly PdfStroke[] {
  return data.flatMap(([tag, attrs]) => {
    const value = (name: string) => Number(attrs[name] ?? 0);
    const d =
      tag === "path" && typeof attrs.d === "string"
        ? attrs.d
        : tag === "circle"
          ? arc(value("cx"), value("cy"), value("r"), value("r"))
          : tag === "ellipse"
            ? arc(value("cx"), value("cy"), value("rx"), value("ry"))
            : null;
    if (!d) return [];
    const linecap = String(attrs.strokeLinecap);
    const linejoin = String(attrs.strokeLinejoin);
    return [
      {
        d,
        linecap: LINECAPS.has(linecap) ? (linecap as PdfStroke["linecap"]) : undefined,
        linejoin: LINEJOINS.has(linejoin) ? (linejoin as PdfStroke["linejoin"]) : undefined,
      },
    ];
  });
}

export const pdfIcons = {
  calendar: strokes(Calendar03Icon),
  envelope: strokes(Mail01Icon),
  phone: strokes(Call02Icon),
  globe: strokes(InternetIcon),
  pin: strokes(Location01Icon),
  seal: strokes(CheckmarkBadge01Icon),
};

export const pdfBrands = {
  pix: { viewBox: "0 0 16 16", paths: ["M11.917 11.71a2.046 2.046 0 0 1-1.454-.602l-2.1-2.1a.4.4 0 0 0-.551 0l-2.108 2.108a2.044 2.044 0 0 1-1.454.602h-.414l2.66 2.66c.83.83 2.177.83 3.007 0l2.667-2.668h-.253zM4.25 4.282c.55 0 1.066.214 1.454.602l2.108 2.108a.39.39 0 0 0 .552 0l2.1-2.1a2.044 2.044 0 0 1 1.453-.602h.253L9.503 1.623a2.127 2.127 0 0 0-3.007 0l-2.66 2.66h.414z", "m14.377 6.496-1.612-1.612a.307.307 0 0 1-.114.023h-.733c-.379 0-.75.154-1.017.422l-2.1 2.1a1.005 1.005 0 0 1-1.425 0L5.268 5.32a1.448 1.448 0 0 0-1.018-.422h-.9a.306.306 0 0 1-.109-.021L1.623 6.496c-.83.83-.83 2.177 0 3.008l1.618 1.618a.305.305 0 0 1 .108-.022h.901c.38 0 .75-.153 1.018-.421L7.375 8.57a1.034 1.034 0 0 1 1.426 0l2.1 2.1c.267.268.638.421 1.017.421h.733c.04 0 .079.01.114.024l1.612-1.612c.83-.83.83-2.178 0-3.008z"] },
  mastercard: { viewBox: "0 0 24 24", paths: ["M0,12a7,7 0 1 0 14,0a7,7 0 1 0 -14,0", "M10,12a7,7 0 1 0 14,0a7,7 0 1 0 -14,0"] },
  elo: { viewBox: "0 -202 638 638", paths: ["M95.7,51.6 C102.5,49.3 109.8,48.1 117.4,48.1 C150.6,48.1 178.3,71.7 184.6,103 L231.6,93.4 C220.8,40.2 173.8,0.1 117.4,0.1 C104.5,0.1 92.1,2.2 80.5,6.1 L95.7,51.6 Z", "M40.2,204 L72,168 C57.8,155.4 48.9,137.1 48.9,116.6 C48.9,96.2 57.8,77.8 72,65.3 L40.2,29.4 C16.1,50.8 0.9,81.9 0.9,116.7 C0.9,151.4 16.1,182.6 40.2,204 Z", "M184.6,130.4 C178.2,161.7 150.6,185.2 117.4,185.2 C109.8,185.2 102.5,184 95.6,181.7 L80.4,227.2 C92,231.1 104.5,233.2 117.4,233.2 C173.8,233.2 220.8,193.2 231.6,140 L184.6,130.4 Z", "M101.2,133.6 C93.4,141.2 82.9,145.8 71.3,145.6 C63.3,145.5 55.9,143.1 49.7,139.1 L34.1,163.9 C44.8,170.6 57.3,174.6 70.9,174.8 C90.6,175.1 108.6,167.3 121.7,154.6 L101.2,133.6 Z M73,32.5 C33.8,31.9 1.4,63.3 0.8,102.5 C0.6,117.2 4.8,131 12.3,142.4 L141.1,87.3 C133.9,56.4 106.3,33.1 73,32.5 Z M30.3,108.1 C30.1,106.5 30,104.8 30,103.1 C30.4,80 49.4,61.5 72.5,61.9 C85.1,62.1 96.3,67.8 103.8,76.8 L30.3,108.1 Z M181.6,0.5 L181.6,137.8 L205.4,147.7 L194.1,174.8 L170.5,165 C165.2,162.7 161.6,159.2 158.9,155.2 C156.3,151.2 154.3,145.6 154.3,138.2 L154.3,0.5 L181.6,0.5 Z", "M267.5,64 C271.7,62.6 276.1,61.9 280.8,61.9 C301.1,61.9 317.9,76.3 321.8,95.4 L350.5,89.5 C343.9,57 315.2,32.6 280.8,32.6 C272.9,32.6 265.3,33.9 258.3,36.2 L267.5,64 Z M233.6,156.9 L253,135 C244.3,127.3 238.9,116.1 238.9,103.6 C238.9,91.1 244.4,79.9 253,72.3 L233.6,50.4 C218.9,63.4 209.6,82.5 209.6,103.7 C209.6,124.9 218.9,143.9 233.6,156.9 Z M321.8,112.1 C317.9,131.2 301,145.6 280.8,145.6 C276.2,145.6 271.7,144.8 267.5,143.4 L258.2,171.2 C265.3,173.6 272.9,174.9 280.8,174.9 C315.2,174.9 343.9,150.5 350.5,118 L321.8,112.1 Z"] },
  boleto: { viewBox: "0 0 16 16", paths: ["M0 2.53h2.49v10.95H0zm11 0h2.49v10.95H11zm-6.02 0h1.24v10.95H4.98zm2.49 0h1.24v10.95H7.47zm7.29 0H16v10.95h-1.24z"] },
} as const;
