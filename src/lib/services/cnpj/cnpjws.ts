import { fetchJson } from "@/lib/http";
import type { InscricaoEstadual } from "@/lib/types";

/**
 * CNPJ.ws (API pública) — usada apenas para ENRIQUECER o cadastro com as
 * Inscrições Estaduais (BrasilAPI/ReceitaWS não retornam IE).
 * Limite público: 3 consultas/minuto → chamada best-effort com timeout curto.
 */
interface CnpjWsPublica {
  estabelecimento?: {
    inscricoes_estaduais?: { inscricao_estadual: string; ativo: boolean; estado?: { sigla: string } }[];
  };
}

export async function fetchInscricoesEstaduais(cnpj: string): Promise<InscricaoEstadual[]> {
  try {
    const raw = await fetchJson<CnpjWsPublica>(`https://publica.cnpj.ws/cnpj/${cnpj}`, { timeoutMs: 4_000, retries: 0 });
    return (raw.estabelecimento?.inscricoes_estaduais ?? []).map((ie) => ({
      numero: ie.inscricao_estadual,
      uf: ie.estado?.sigla ?? "",
      ativa: Boolean(ie.ativo),
    }));
  } catch {
    return [];
  }
}
