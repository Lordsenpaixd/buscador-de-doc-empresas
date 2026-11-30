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
  linkConsultaManual?: string;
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
  /** null = a fonte estava fora do ar (ex.: "SISTEMA_INDISPONIVEL") */
  nadaConsta: boolean | null;
  descricao: string;
  emitidaEm: string | null;
  linkManual: string | null;
}

/** "30/11/2026 16:58" (horário de Brasília) → ISO 8601. */
export function dataHoraTcuParaIso(v: string | undefined | null): string | null {
  if (!v) return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(v);
  if (m) return new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4] ?? "00"}:${m[5] ?? "00"}:00-03:00`).toISOString();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function classificar(item: CertidaoTcuItem): FonteConsolidada | null {
  const txt = `${item.emissor ?? ""} ${item.tipo ?? ""} ${item.descricao ?? ""}`.toUpperCase();
  if (txt.includes("CNEP")) return "CNEP";
  if (txt.includes("CEIS")) return "CEIS";
  if (txt.includes("CNJ") || txt.includes("IMPROBIDADE") || txt.includes("CNIA")) return "CNJ";
  if (txt.includes("TCU") || txt.includes("INID")) return "TCU";
  return null;
}

/** true = nada consta, false = consta, null = fonte indisponível/indeterminado. */
export function interpretarSituacao(situacao: string | undefined): boolean | null {
  const s = (situacao ?? "").toUpperCase().replace(/[\s-]+/g, "_");
  if (s.includes("NADA_CONSTA")) return true;
  if (s.includes("INDISPONIVEL") || s.includes("ERRO") || s.includes("FALHA")) return null;
  if (s.includes("CONSTA")) return false;
  return null;
}

export function parseCertidaoConsolidada(resp: CertidaoTcuResponse): ItemConsolidado[] {
  const out: ItemConsolidado[] = [];
  for (const item of resp.certidoes ?? []) {
    const fonte = classificar(item);
    if (!fonte) continue;
    out.push({
      fonte,
      nadaConsta: interpretarSituacao(item.situacao),
      descricao: item.observacao || item.descricao || item.tipo || fonte,
      emitidaEm: dataHoraTcuParaIso(item.dataHoraEmissao ?? resp.dataHoraEmissao),
      linkManual: item.linkConsultaManual ?? null,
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
