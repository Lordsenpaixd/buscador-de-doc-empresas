import { withCache, TTL, type Cached } from "@/lib/cache";
import { DOCUMENTOS_POR_ID } from "@/lib/domain/documentos";
import type { Empresa, ResultadoConsulta } from "@/lib/types";
import { InfoSimplesProvider } from "./infosimples";
import { SerproProvider } from "./serpro";
import type { CertidaoId, CertidaoProvider } from "./types";

export type { CertidaoId } from "./types";

export const CERTIDOES: CertidaoId[] = ["cnd_federal", "cnd_estadual", "crf_fgts", "cndt"];

/** Ordem de preferência dos provedores comerciais. */
const PROVIDERS: CertidaoProvider[] = [new SerproProvider(), new InfoSimplesProvider()];

/**
 * Fallback inteligente: sem chave comercial (ou se o provedor falhar),
 * devolve status INDISPONIVEL + link direto e parametrizado para o portal
 * oficial (PGFN, Caixa, TST, SEFAZ da UF da sede detectada pelo CNPJ).
 */
function fallbackLink(id: CertidaoId, empresa: Empresa, motivo: string): ResultadoConsulta {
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

async function consultarUma(id: CertidaoId, empresa: Empresa): Promise<ResultadoConsulta> {
  const candidatos = PROVIDERS.filter((p) => p.isConfigurado() && p.suporta(id, empresa));
  if (candidatos.length === 0) {
    return fallbackLink(id, empresa, "Portal exige CAPTCHA/certificado: emita pelo link e anexe o PDF.");
  }
  for (const p of candidatos) {
    try {
      const r = await p.consultar(id, empresa);
      return { ...r, linkEmissao: r.linkEmissao ?? DOCUMENTOS_POR_ID[id].link?.(empresa) };
    } catch (err) {
      console.warn(`[certidoes] ${p.nome} falhou para ${id}:`, (err as Error).message);
    }
  }
  return fallbackLink(id, empresa, "Provedor comercial não respondeu — emita pelo link oficial.");
}

export function consultarCertidoes(empresa: Empresa): Promise<Cached<ResultadoConsulta[]>> {
  return withCache(
    `certidoes:${empresa.cnpj}`,
    (r) => (r.every((x) => x.status === "INDISPONIVEL") ? 60 : TTL.certidoes),
    () => Promise.all(CERTIDOES.map((id) => consultarUma(id, empresa))),
  );
}

export function provedoresConfigurados(): string[] {
  return PROVIDERS.filter((p) => p.isConfigurado()).map((p) => p.nome);
}
