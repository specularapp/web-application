import type { DocumentClient, DocumentLine, DocumentPerson } from "./types";

/* O que as amostras de pedido e nota dividem enquanto o banco não existe: a equipe, os clientes e o jeito de montar
   datas e linhas. Os clientes são os mesmos dos orçamentos de exemplo, para a história fechar de uma tela para outra. */

const DAY = 24 * 60 * 60 * 1000;

export const sampleOwners: Record<"ana" | "bruno" | "carla", DocumentPerson> = {
  ana: { name: "Ana Ribeiro", avatarUrl: null },
  bruno: { name: "Bruno Lima", avatarUrl: null },
  carla: { name: "Carla Mendes", avatarUrl: null },
};

export const sampleClients: Record<"vitalis" | "duarte" | "bloom" | "fast" | "prates" | "volta", DocumentClient> = {
  vitalis: { name: "Beatriz Lemos", company: "Clínica Vitalis", avatarUrl: null, email: "beatriz@vitalis.com.br", document: "12.345.678/0001-90" },
  duarte: { name: "Marina Duarte", company: "Duarte Arquitetura", avatarUrl: null, email: "marina@duartearq.com.br", document: "23.456.789/0001-01" },
  bloom: { name: "Camila Rezende", company: "Bloom Cosméticos", avatarUrl: null, email: "camila@bloom.com.br", document: "34.567.890/0001-12" },
  fast: { name: "Aleph Ramos", company: "Fast Sistemas Construtivos", avatarUrl: null, document: "45.678.901/0001-23" },
  prates: { name: "Juliana Prates", company: "Prates Advocacia", avatarUrl: null, email: "juliana@prates.adv.br", document: "56.789.012/0001-34" },
  volta: { name: "Lucas Andrade", company: "Volta Bikes", avatarUrl: null, email: "lucas@voltabikes.com.br", document: "67.890.123/0001-45" },
};

/** Um instante a tantos dias de agora: negativo é passado, positivo é futuro. */
export const dayFrom = (now: number, days: number) => new Date(now + days * DAY).toISOString();

let sequence = 0;

/** Uma linha do documento, com o preço em reais escrito como se lê. */
export const line = (name: string, reais: number, quantity = 1): DocumentLine => ({ id: `linha-${++sequence}`, name, quantity, unitPrice: Math.round(reais * 100) });
