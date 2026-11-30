import { withCache, TTL, type Cached } from "@/lib/cache";
import { HttpError } from "@/lib/http";
import type { Empresa } from "@/lib/types";
import { fetchBrasilApi } from "./brasilapi";
import { fetchInscricoesEstaduais } from "./cnpjws";
import { fetchReceitaWs } from "./receitaws";

export class CnpjNaoEncontradoError extends Error {
  constructor(cnpj: string) {
    super(`CNPJ ${cnpj} não encontrado na base da Receita Federal.`);
    this.name = "CnpjNaoEncontradoError";
  }
}

/**
 * Estratégia de fallback: BrasilAPI → ReceitaWS.
 * Um 404 da BrasilAPI é definitivo (CNPJ inexistente); erros de rede/5xx/429
 * disparam o provedor secundário. Depois, enriquece com IE via CNPJ.ws.
 */
async function loadEmpresa(cnpj: string): Promise<Empresa> {
  let empresa: Empresa;
  try {
    empresa = await fetchBrasilApi(cnpj);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) throw new CnpjNaoEncontradoError(cnpj);
    console.warn(`[cnpj] BrasilAPI falhou (${(err as Error).message}); tentando ReceitaWS`);
    try {
      empresa = await fetchReceitaWs(cnpj);
    } catch (err2) {
      if (err2 instanceof HttpError && err2.status === 404) throw new CnpjNaoEncontradoError(cnpj);
      throw new Error("Não foi possível consultar o CNPJ nas bases públicas (BrasilAPI e ReceitaWS). Tente novamente em instantes.");
    }
  }
  empresa.inscricoesEstaduais = await fetchInscricoesEstaduais(cnpj);
  return empresa;
}

export function consultarEmpresa(cnpj: string): Promise<Cached<Empresa>> {
  return withCache(`cnpj:${cnpj}`, TTL.cnpj, () => loadEmpresa(cnpj));
}
