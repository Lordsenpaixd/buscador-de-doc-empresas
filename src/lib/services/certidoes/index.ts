import { withCache, TTL, type Cached } from "@/lib/cache";
import { DOCUMENTOS_POR_ID } from "@/lib/domain/documentos";
import type { Empresa, ResultadoConsulta } from "@/lib/types";
import { InfoSimplesProvider } from "./infosimples";
import { CERTIDOES, fallbackLink, MOTIVO_SEM_PROVEDOR } from "./links";
import { SerproProvider } from "./serpro";
import type { CertidaoId, CertidaoProvider } from "./types";

export type { CertidaoId } from "./types";
export { CERTIDOES } from "./links";

/** Ordem de preferência dos provedores comerciais. */
const PROVIDERS: CertidaoProvider[] = [new SerproProvider(), new InfoSimplesProvider()];

async function consultarUma(id: CertidaoId, empresa: Empresa): Promise<ResultadoConsulta> {
  const candidatos = PROVIDERS.filter((p) => p.isConfigurado() && p.suporta(id, empresa));
  if (candidatos.length === 0) {
    return fallbackLink(id, empresa, MOTIVO_SEM_PROVEDOR);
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
