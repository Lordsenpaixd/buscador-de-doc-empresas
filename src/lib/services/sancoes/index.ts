import { withCache, TTL, type Cached } from "@/lib/cache";
import type { ResultadoConsulta } from "@/lib/types";
import { loadSancoes } from "./core";

/** Versão de servidor (API Routes), com cache em memória/Redis. */
export function consultarSancoes(cnpj: string): Promise<Cached<ResultadoConsulta[]>> {
  // Falha parcial (exceto CADIN, que nunca tem API) → cache de apenas 5 min.
  const ttl = (r: ResultadoConsulta[]) =>
    r.some((x) => x.status === "INDISPONIVEL" && x.documentoId !== "cadin") ? 300 : TTL.sancoes;
  return withCache(`sancoes:${cnpj}`, ttl, () => loadSancoes(cnpj));
}
