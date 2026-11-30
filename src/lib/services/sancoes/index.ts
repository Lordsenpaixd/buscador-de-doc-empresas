import { withCache, TTL, type Cached } from "@/lib/cache";
import { PORTAIS_FEDERAIS } from "@/lib/domain/portais";
import type { ResultadoConsulta, SancaoRegistro } from "@/lib/types";
import { consultarCertidaoConsolidadaTcu, type ItemConsolidado } from "./tcu";
import { consultarCadastroCgu, isPortalTransparenciaConfigurado, sancaoVigente } from "./transparencia";

/**
 * Orquestra as consultas de idoneidade (grupo E) em paralelo:
 *  - CEIS / CNEP → API Portal da Transparência (se houver chave), senão certidão consolidada TCU
 *  - TCU / CNJ   → certidão consolidada TCU (API pública)
 *  - CADIN       → sem API pública (login gov.br) → link
 * Falhas isoladas viram status INDISPONIVEL com link — nunca derrubam o painel.
 */

const LINKS: Record<string, string> = {
  ceis: PORTAIS_FEDERAIS.ceis,
  cnep: PORTAIS_FEDERAIS.cnep,
  tcu_inidoneos: PORTAIS_FEDERAIS.certidaoConsolidadaTcu,
  cnj_improbidade: PORTAIS_FEDERAIS.cnjImprobidade,
  cadin: PORTAIS_FEDERAIS.cadin,
};

function indisponivel(documentoId: string, motivo: string): ResultadoConsulta {
  return {
    documentoId,
    status: "INDISPONIVEL",
    resumo: motivo,
    fonte: "—",
    consultadoEm: new Date().toISOString(),
    linkEmissao: LINKS[documentoId],
  };
}

function deCgu(documentoId: "ceis" | "cnep", registros: SancaoRegistro[]): ResultadoConsulta {
  const vigentes = registros.filter((r) => sancaoVigente(r));
  return {
    documentoId,
    status: vigentes.length ? "IRREGULAR" : "REGULAR",
    resumo: vigentes.length
      ? `${vigentes.length} sanção(ões) vigente(s)`
      : registros.length
        ? `Nada consta vigente (${registros.length} registro(s) encerrado(s))`
        : "Nada consta",
    fonte: "Portal da Transparência (CGU)",
    consultadoEm: new Date().toISOString(),
    linkEmissao: LINKS[documentoId],
    registros,
  };
}

function deConsolidada(documentoId: string, item: ItemConsolidado | undefined): ResultadoConsulta {
  if (!item) return indisponivel(documentoId, "Item não retornado pela certidão consolidada do TCU");
  return {
    documentoId,
    status: item.nadaConsta ? "REGULAR" : "IRREGULAR",
    resumo: item.nadaConsta ? "Nada consta" : `CONSTA registro — ${item.descricao}`,
    fonte: "TCU — Certidão Consolidada de Pessoa Jurídica",
    consultadoEm: item.emitidaEm ?? new Date().toISOString(),
    linkEmissao: LINKS[documentoId],
  };
}

async function loadSancoes(cnpj: string): Promise<ResultadoConsulta[]> {
  const usarCgu = isPortalTransparenciaConfigurado();

  const [consolidada, ceis, cnep] = await Promise.allSettled([
    consultarCertidaoConsolidadaTcu(cnpj),
    usarCgu ? consultarCadastroCgu("ceis", cnpj) : Promise.reject(new Error("sem chave")),
    usarCgu ? consultarCadastroCgu("cnep", cnpj) : Promise.reject(new Error("sem chave")),
  ]);

  const itens = consolidada.status === "fulfilled" ? consolidada.value : [];
  const porFonte = (f: ItemConsolidado["fonte"]) => itens.find((i) => i.fonte === f);
  const tcuFalhou = consolidada.status === "rejected";
  if (tcuFalhou) console.warn("[sancoes] API TCU indisponível:", (consolidada.reason as Error)?.message);

  const resolverCgu = (id: "ceis" | "cnep", r: PromiseSettledResult<SancaoRegistro[]>): ResultadoConsulta => {
    if (r.status === "fulfilled") return deCgu(id, r.value);
    const viaTcu = porFonte(id.toUpperCase() as "CEIS" | "CNEP");
    if (viaTcu) return deConsolidada(id, viaTcu);
    return indisponivel(
      id,
      usarCgu ? "Portal da Transparência não respondeu" : "Configure PORTAL_TRANSPARENCIA_API_KEY ou consulte pelo link",
    );
  };

  return [
    resolverCgu("ceis", ceis),
    resolverCgu("cnep", cnep),
    tcuFalhou ? indisponivel("tcu_inidoneos", "API do TCU não respondeu") : deConsolidada("tcu_inidoneos", porFonte("TCU")),
    tcuFalhou ? indisponivel("cnj_improbidade", "API do TCU não respondeu") : deConsolidada("cnj_improbidade", porFonte("CNJ")),
    indisponivel("cadin", "Sem API pública — consulta exige login gov.br (e-CAC/Regularize)"),
  ];
}

export function consultarSancoes(cnpj: string): Promise<Cached<ResultadoConsulta[]>> {
  // Falha parcial (exceto CADIN, que nunca tem API) → cache de apenas 5 min.
  const ttl = (r: ResultadoConsulta[]) =>
    r.some((x) => x.status === "INDISPONIVEL" && x.documentoId !== "cadin") ? 300 : TTL.sancoes;
  return withCache(`sancoes:${cnpj}`, ttl, () => loadSancoes(cnpj));
}
