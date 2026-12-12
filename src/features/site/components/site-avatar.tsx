import type { ComponentProps } from "react";
import { Avatar as BaseAvatar } from "@/components/ui/avatar";

/* O elenco das telas do site: cada personagem de exemplo tem sempre o mesmo rosto, em toda a página, escolhido pela
   primeira palavra do nome (a Camila é a mesma pessoa como "Camila" e como "Camila Reis"; a Duarte Arquitetura leva
   o rosto da Marina, que é quem fala por ela). O número é o do arquivo em `public/banners/faces`. */
const cast: Record<string, number> = {
  marina: 1,
  duarte: 1,
  camila: 6,
  maya: 4,
  lia: 2,
  bia: 3,
  sam: 7,
  rafa: 8,
  davi: 10,
  padaria: 12,
  estudio: 9,
  loja: 5,
  clinica: 11,
};

/* Quem não está no elenco recebe um rosto do resto da pasta, sempre o mesmo para o mesmo nome. */
const pool = [12, 9, 3, 8, 10, 2, 5, 11];

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function faceOf(name: string) {
  const first = plain(name.trim().split(/\s+/)[0] ?? "");
  const sum = [...plain(name)].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  const number = cast[first] ?? pool[sum % pool.length];
  return `/banners/faces/face-${String(number).padStart(2, "0")}.jpg`;
}

/**
 * O avatar das telas do site público (2026-12-11, a pedido: "troque todos os avatares da landing page e coloque
 * foto de pessoas reais de banco de imagem"). É o `Avatar` da casa com a foto já escolhida pelo nome: os rostos
 * desenhados do sistema dão lugar a retratos do Unsplash, guardados em `public/banners/faces` (uma pasta que o
 * proxy já serve sem login; em `public/site` o caminho cairia na rota do site). As seções importam este no lugar
 * do `Avatar` de `components/ui`, e nada mais muda nelas.
 */
export function Avatar({ name, src, ...props }: ComponentProps<typeof BaseAvatar>) {
  return <BaseAvatar name={name} src={src ?? faceOf(name)} {...props} />;
}
