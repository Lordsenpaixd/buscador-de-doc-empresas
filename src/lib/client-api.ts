"use client";

import { loadEmpresa } from "@/lib/services/cnpj/core";
import { certidoesSomenteLinks } from "@/lib/services/certidoes/links";
import { loadSancoes } from "@/lib/services/sancoes/core";
import type { Empresa, ResultadoConsulta } from "@/lib/types";

/**
 * Camada de acesso a dados usada pelos componentes.
 *
 *  - Modo servidor (`npm run dev` / `next start` / Vercel): chama as API Routes
 *    (/api/...), que têm cache em memória/Redis e podem usar chaves secretas
 *    (Portal da Transparência, InfoSimples, Serpro).
 *  - Modo estático (GitHub Pages, NEXT_PUBLIC_STATIC_EXPORT=1): não há servidor,
 *    então as APIs públicas são chamadas direto do navegador, com cache em
 *    localStorage. Chaves secretas nunca vão para o navegador: certidões ficam
 *    como links oficiais e CEIS/CNEP vêm da certidão consolidada do TCU.
 */
export const MODO_ESTATICO = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";

export class ConsultaError extends Error {
  constructor(message: string, public readonly naoEncontrado = false) {
    super(message);
  }
}

export interface Resultado<T> {
  data: T;
  fetchedAt: string;
  provedores?: string[];
}

function lerCache<T>(chave: string, ttlSeg: number): Resultado<T> | null {
  try {
    const raw = localStorage.getItem(`doclicita:cache:${chave}`);
    if (!raw) return null;
    const hit = JSON.parse(raw) as Resultado<T>;
    return Date.now() - new Date(hit.fetchedAt).getTime() < ttlSeg * 1000 ? hit : null;
  } catch {
    return null;
  }
}

function gravarCache<T>(chave: string, valor: Resultado<T>) {
  try {
    localStorage.setItem(`doclicita:cache:${chave}`, JSON.stringify(valor));
  } catch {
    /* storage cheio / modo privado */
  }
}

async function viaApi<T>(url: string): Promise<Resultado<T>> {
  const r = await fetch(url);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new ConsultaError(body.error ?? `HTTP ${r.status}`, r.status === 404);
  return body;
}

async function noNavegador<T>(chave: string, ttlSeg: number, loader: () => Promise<T>, forcar = false): Promise<Resultado<T>> {
  if (!forcar) {
    const hit = lerCache<T>(chave, ttlSeg);
    if (hit) return hit;
  }
  const valor = { data: await loader(), fetchedAt: new Date().toISOString() };
  gravarCache(chave, valor);
  return valor;
}

export async function obterEmpresa(cnpj: string): Promise<Resultado<Empresa>> {
  if (!MODO_ESTATICO) return viaApi(`/api/cnpj/${cnpj}`);
  try {
    return await noNavegador(`cnpj:${cnpj}`, 86_400, () => loadEmpresa(cnpj));
  } catch (err) {
    const e = err as Error;
    throw new ConsultaError(e.message, e.name === "CnpjNaoEncontradoError");
  }
}

export async function obterSancoes(cnpj: string, forcar = false): Promise<Resultado<ResultadoConsulta[]>> {
  if (!MODO_ESTATICO) return viaApi(`/api/sancoes/${cnpj}`);
  return noNavegador(`sancoes:${cnpj}`, 6 * 3600, () => loadSancoes(cnpj), forcar);
}

export async function obterCertidoes(empresa: Empresa): Promise<Resultado<ResultadoConsulta[]>> {
  if (!MODO_ESTATICO) return viaApi(`/api/certidoes/${empresa.cnpj}`);
  return { data: certidoesSomenteLinks(empresa), fetchedAt: new Date().toISOString(), provedores: [] };
}
