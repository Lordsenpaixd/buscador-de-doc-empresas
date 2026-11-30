import { withCache, TTL, type Cached } from "@/lib/cache";
import type { Empresa } from "@/lib/types";
import { loadEmpresa } from "./core";

export { CnpjNaoEncontradoError } from "./core";

/** Versão de servidor (API Routes), com cache em memória/Redis. */
export function consultarEmpresa(cnpj: string): Promise<Cached<Empresa>> {
  return withCache(`cnpj:${cnpj}`, TTL.cnpj, () => loadEmpresa(cnpj));
}
