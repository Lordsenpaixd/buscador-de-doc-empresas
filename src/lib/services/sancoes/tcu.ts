import { fetchJson } from "@/lib/http";

/**
 * API pública de Certidões do TCU (sem chave):
 *   GET https://certidoes-apf.apps.tcu.gov.br/api/rest/publico/certidoes/{cnpj}?seEmitirPDF=false
 *
 * Retorna a "Certidão Consolidada de Pessoa Jurídica", que agrega:
 *   - TCU  — Licitantes Inidôneos
 *   - CNJ  — CNIA (Condenações por Improbidade Administrativa e Inelegibilidade)
 *   - CGU  — CEIS e CNEP (Portal da Transparência)
 *
 * O parser é defensivo (identifica cada certidão pelo emissor/tipo), pois o
 * contrato da API não é versionado publicamente.
 */
const URL_TCU = "https://certidoes-apf.apps.tcu.gov.br/api/rest/publico/certidoes";

interface CertidaoTcuItem {
  emissor?: string;
  tipo?: string;
  descricao?: string;
  situacao?: string;
  dataHoraEmissao?: string;
  observacao?: string | null;
}

interface CertidaoTcuResponse {
  razaoSocial?: string;
  cnpj?: string;
  dataHoraEmissao?: string;
  certidoes?: CertidaoTcuItem[];
  seCnpjEncontradoNaBaseTcu?: boolean;
}

export type FonteConsolidada = "TCU" | "CNJ" | "CEIS" | "CNEP";

export interface ItemConsolidado {
  fonte: FonteConsolidada;
  nadaConsta: boolean;
  descricao: string;
  emitidaEm: string | null;
}

function classificar(item: CertidaoTcuItem): FonteConsolidada | null {
  const txt = `${item.emissor ?? ""} ${item.tipo ?? ""} ${item.descricao ?? ""}`.toUpperCase();
  if (txt.includes("CNEP")) return "CNEP";
  if (txt.includes("CEIS")) return "CEIS";
  if (txt.includes("CNJ") || txt.includes("IMPROBIDADE") || txt.includes("CNIA")) return "CNJ";
  if (txt.includes("TCU") || txt.includes("INID")) return "TCU";
  return null;
}

export function interpretarSituacao(situacao: string | undefined): boolean | null {
  const s = (situacao ?? "").toUpperCase().replace(/[\s-]+/g, "_");
  if (s.includes("NADA_CONSTA")) return true;
  if (s.includes("CONSTA")) return false;
  return null;
}

export function parseCertidaoConsolidada(resp: CertidaoTcuResponse): ItemConsolidado[] {
  const out: ItemConsolidado[] = [];
  for (const item of resp.certidoes ?? []) {
    const fonte = classificar(item);
    const nadaConsta = interpretarSituacao(item.situacao);
    if (!fonte || nadaConsta === null) continue;
    out.push({
      fonte,
      nadaConsta,
      descricao: item.observacao || item.descricao || item.tipo || fonte,
      emitidaEm: item.dataHoraEmissao ?? resp.dataHoraEmissao ?? null,
    });
  }
  return out;
}

export async function consultarCertidaoConsolidadaTcu(cnpj: string): Promise<ItemConsolidado[]> {
  const resp = await fetchJson<CertidaoTcuResponse>(`${URL_TCU}/${cnpj}?seEmitirPDF=false`, {
    timeoutMs: 15_000,
    retries: 1,
  });
  return parseCertidaoConsolidada(resp);
}
