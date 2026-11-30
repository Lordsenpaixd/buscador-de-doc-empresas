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

/**
 * URL de uma instância com servidor (Vercel/Render/Docker). Quando definida no
 * build estático, o GitHub Pages usa essa API (com chaves e cache no servidor) e
 * só recorre às chamadas diretas do navegador se ela falhar.
 */
export const API_REMOTA = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const BASE_API = MODO_ESTATICO ? API_REMOTA : "";
const USA_API = !MODO_ESTATICO || Boolean(API_REMOTA);

export class ConsultaError extends Error {
  constructor(
    message: string,
    public readonly naoEncontrado = false,
    /** Erro definitivo da API (4xx) — não adianta tentar outro caminho. */
    public readonly definitivo = false,
  ) {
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

async function viaApi<T>(path: string, timeoutMs = 60_000): Promise<Resultado<T>> {
  const r = await fetch(`${BASE_API}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new ConsultaError(body.error ?? `HTTP ${r.status}`, r.status === 404, r.status >= 400 && r.status < 500 && r.status !== 429);
  return body;
}

/**
 * Tenta a API (servidor local ou remoto). No modo estático, se a API remota
 * estiver fora do ar/lenta, recorre ao carregamento direto no navegador.
 */
async function apiComFallback<T>(path: string, fallback: () => Promise<Resultado<T>>): Promise<Resultado<T>> {
  if (!USA_API) return fallback();
  if (!MODO_ESTATICO) return viaApi(path);
  try {
    return await viaApi<T>(path, 25_000);
  } catch (err) {
    if (err instanceof ConsultaError && err.definitivo) throw err;
    console.warn("[client-api] API remota indisponível, consultando direto do navegador:", (err as Error).message);
    return fallback();
  }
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

export function obterEmpresa(cnpj: string): Promise<Resultado<Empresa>> {
  return apiComFallback(`/api/cnpj/${cnpj}`, async () => {
    try {
      return await noNavegador(`cnpj:${cnpj}`, 86_400, () => loadEmpresa(cnpj));
    } catch (err) {
      const e = err as Error;
      throw new ConsultaError(e.message, e.name === "CnpjNaoEncontradoError");
    }
  });
}

export function obterSancoes(cnpj: string, forcar = false): Promise<Resultado<ResultadoConsulta[]>> {
  return apiComFallback(`/api/sancoes/${cnpj}`, () => noNavegador(`sancoes:${cnpj}`, 6 * 3600, () => loadSancoes(cnpj), forcar));
}

export function obterCertidoes(empresa: Empresa): Promise<Resultado<ResultadoConsulta[]>> {
  return apiComFallback(`/api/certidoes/${empresa.cnpj}`, async () => ({
    data: certidoesSomenteLinks(empresa),
    fetchedAt: new Date().toISOString(),
    provedores: [],
  }));
}
