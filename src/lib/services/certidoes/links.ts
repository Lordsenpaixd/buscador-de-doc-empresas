import { DOCUMENTOS_POR_ID } from "@/lib/domain/documentos";
import type { Empresa, ResultadoConsulta } from "@/lib/types";
import type { CertidaoId } from "./types";

export const CERTIDOES: CertidaoId[] = ["cnd_federal", "cnd_estadual", "crf_fgts", "cndt"];

export const MOTIVO_SEM_PROVEDOR = "Portal exige CAPTCHA/certificado: emita pelo link e anexe o PDF.";

/**
 * Fallback inteligente: sem chave comercial (ou se o provedor falhar),
 * devolve status INDISPONIVEL + link direto e parametrizado para o portal
 * oficial (PGFN, Caixa, TST, SEFAZ da UF da sede detectada pelo CNPJ).
 * Não depende de servidor — também é usado no modo estático (GitHub Pages).
 */
export function fallbackLink(id: CertidaoId, empresa: Empresa, motivo: string): ResultadoConsulta {
  const doc = DOCUMENTOS_POR_ID[id];
  const obs = doc.observacao?.(empresa);
  return {
    documentoId: id,
    status: "INDISPONIVEL",
    resumo: obs ? `${motivo} ${obs}` : motivo,
    fonte: "Link oficial",
    consultadoEm: new Date().toISOString(),
    linkEmissao: doc.link?.(empresa),
  };
}

export function certidoesSomenteLinks(empresa: Empresa): ResultadoConsulta[] {
  return CERTIDOES.map((id) => fallbackLink(id, empresa, MOTIVO_SEM_PROVEDOR));
}
