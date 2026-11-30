import { fetchJson } from "@/lib/http";
import type { SancaoRegistro } from "@/lib/types";
import { toISODate } from "../cnpj/normalize";

/**
 * API de Dados do Portal da Transparência (CGU)
 * Docs: https://api.portaldatransparencia.gov.br/swagger-ui/index.html
 * Requer header `chave-api-dados` (cadastro gratuito). Limite: 90 req/min (06h–24h).
 */
const BASE = "https://api.portaldatransparencia.gov.br/api-de-dados";
const MAX_PAGINAS = 5; // 15 registros por página

interface SancaoPortal {
  id: number;
  dataInicioSancao?: string | null;
  dataFimSancao?: string | null;
  tipoSancao?: { descricaoResumida?: string; descricaoPortal?: string };
  orgaoSancionador?: { nome?: string; siglaUf?: string; poder?: string };
  fundamentacao?: { descricao?: string }[];
  numeroProcesso?: string | null;
  valorMulta?: string | number | null;
}

export function isPortalTransparenciaConfigurado(): boolean {
  return Boolean(process.env.PORTAL_TRANSPARENCIA_API_KEY);
}

async function listarPaginado(cadastro: "ceis" | "cnep", cnpj: string): Promise<SancaoPortal[]> {
  const key = process.env.PORTAL_TRANSPARENCIA_API_KEY!;
  const all: SancaoPortal[] = [];
  for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
    const page = await fetchJson<SancaoPortal[]>(`${BASE}/${cadastro}?codigoSancionado=${cnpj}&pagina=${pagina}`, {
      headers: { "chave-api-dados": key },
      timeoutMs: 12_000,
      retries: 1,
    });
    all.push(...page);
    if (page.length < 15) break;
  }
  return all;
}

/** Sanção vigente = sem data fim ou com data fim >= hoje. */
export function sancaoVigente(r: Pick<SancaoRegistro, "dataFim">, hojeISO = new Date().toISOString().slice(0, 10)): boolean {
  return !r.dataFim || r.dataFim >= hojeISO;
}

export async function consultarCadastroCgu(cadastro: "ceis" | "cnep", cnpj: string): Promise<SancaoRegistro[]> {
  const raw = await listarPaginado(cadastro, cnpj);
  return raw.map((s) => ({
    cadastro: cadastro.toUpperCase() as "CEIS" | "CNEP",
    tipoSancao: s.tipoSancao?.descricaoPortal ?? s.tipoSancao?.descricaoResumida ?? "Sanção",
    orgaoSancionador: [s.orgaoSancionador?.nome, s.orgaoSancionador?.siglaUf].filter(Boolean).join(" / "),
    dataInicio: toISODate(s.dataInicioSancao),
    dataFim: toISODate(s.dataFimSancao),
    fundamentacao: s.fundamentacao?.map((f) => f.descricao).filter(Boolean).join("; ") || null,
    processo: s.numeroProcesso ?? null,
  }));
}
