import { DOCUMENTOS, type Finalidade, type TipoDocumento } from "@/lib/domain/documentos";
import type { ResultadoIndices } from "@/lib/domain/indices";
import { avaliarValidade } from "@/lib/domain/validade";
import type { Empresa, ResultadoConsulta, StatusDocumento } from "@/lib/types";

/** Subconjunto do upload necessário para o cálculo (sem o Blob — função pura/testável). */
export interface UploadInfo {
  documentoId: string;
  dataValidade: string | null;
  nomeArquivo: string;
}

export interface ItemChecklist {
  doc: TipoDocumento;
  status: StatusDocumento;
  detalhe: string;
  fonte: string;
  link?: string;
  consulta?: ResultadoConsulta;
  /** true enquanto a consulta à API ainda está em andamento. */
  carregando?: boolean;
}

export interface EntradaChecklist {
  empresa: Empresa;
  consultas: Record<string, ResultadoConsulta | undefined>;
  consultasCarregando: boolean;
  uploads: UploadInfo[];
  gerados: Set<string>;
  indices: ResultadoIndices | null;
  finalidade: Finalidade;
  hoje?: string;
}

/** Melhor upload = maior validade (sem validade conta como "infinito"). */
function melhorUpload(ups: UploadInfo[]): UploadInfo | undefined {
  return [...ups].sort((a, b) => (b.dataValidade ?? "9999") .localeCompare(a.dataValidade ?? "9999"))[0];
}

function porUpload(ups: UploadInfo[], hoje?: string): { status: StatusDocumento; detalhe: string } | null {
  const best = melhorUpload(ups);
  if (!best) return null;
  const v = avaliarValidade(best.dataValidade, hoje);
  const extra = ups.length > 1 ? ` (${ups.length} arquivos)` : "";
  return { status: v.status, detalhe: `${best.nomeArquivo} — ${v.texto}${extra}` };
}

export function montarChecklist(input: EntradaChecklist): ItemChecklist[] {
  const { empresa, consultas, uploads, gerados, indices, finalidade, hoje } = input;

  return DOCUMENTOS.filter((d) => d.finalidades.includes(finalidade)).map((doc): ItemChecklist => {
    const ups = uploads.filter((u) => u.documentoId === doc.id);
    const up = porUpload(ups, hoje);
    const link = doc.link?.(empresa);
    const base = { doc, link };
    const consulta = consultas[doc.id];

    switch (doc.id) {
      case "cartao_cnpj": {
        const ativa = empresa.situacaoCadastral.toUpperCase() === "ATIVA";
        return {
          ...base,
          status: ativa ? "REGULAR" : "IRREGULAR",
          detalhe: `Situação cadastral: ${empresa.situacaoCadastral}${ativa ? "" : " — empresa não pode ser habilitada"}`,
          fonte: empresa.fonte,
        };
      }
      case "contrato_social":
        return {
          ...base,
          ...(up ?? { status: "PENDENTE" as const, detalhe: `Envie o ato constitutivo consolidado. QSA na RFB: ${empresa.qsa.length} sócio(s)/administrador(es).` }),
          fonte: up ? "Upload" : "RFB (QSA) + upload",
        };
      case "inscricao_estadual": {
        if (up) return { ...base, ...up, fonte: "Upload" };
        const ativas = empresa.inscricoesEstaduais.filter((i) => i.ativa);
        if (ativas.length)
          return { ...base, status: "REGULAR", detalhe: ativas.map((i) => `IE ${i.numero} (${i.uf})`).join(", "), fonte: "CNPJ.ws" };
        if (empresa.inscricoesEstaduais.length)
          return { ...base, status: "PENDENTE", detalhe: "Inscrição(ões) estadual(is) INATIVA(s) — verifique no SINTEGRA/CCC", fonte: "CNPJ.ws" };
        return { ...base, status: "INDISPONIVEL", detalhe: "IE não localizada via API (pode ser isenta/prestadora de serviço). Confira no CCC.", fonte: "Link oficial" };
      }
      case "balanco_dre": {
        if (ups.length >= 2) return { ...base, status: "REGULAR", detalhe: `${ups.length} arquivo(s) enviados`, fonte: "Upload" };
        return {
          ...base,
          status: "PENDENTE",
          detalhe: ups.length === 1 ? "1 arquivo enviado — envie os 2 últimos exercícios" : "Envie Balanço + DRE dos 2 últimos exercícios",
          fonte: "Upload",
        };
      }
      case "indices_contabeis": {
        if (!indices) return { ...base, status: "PENDENTE", detalhe: "Preencha os dados do balanço na aba Índices Contábeis", fonte: "Cálculo" };
        const txt = indices.indices.map((i) => `${i.id} ${i.valor == null ? "∞" : i.valor.toFixed(2).replace(".", ",")}`).join(" • ");
        return {
          ...base,
          status: indices.habilitado === true ? "REGULAR" : indices.habilitado === false ? "IRREGULAR" : "PENDENTE",
          detalhe: txt,
          fonte: "Cálculo",
        };
      }
    }

    if (doc.modo === "GERADO") {
      return gerados.has(doc.id)
        ? { ...base, status: "REGULAR", detalhe: "Gerado nesta sessão", fonte: "DocLicita" }
        : { ...base, status: "PENDENTE", detalhe: doc.id === "oficio_prorrogacao" ? "Gere o ofício na aba Renovação" : "Gere na aba Declarações", fonte: "DocLicita" };
    }

    if (consulta) {
      // Resultado conclusivo da API prevalece; IRREGULAR nunca é "mascarado" por upload.
      if (consulta.status === "REGULAR" || consulta.status === "IRREGULAR") {
        const v = consulta.validade ? avaliarValidade(consulta.validade, hoje) : null;
        const status = consulta.status === "REGULAR" && v && v.status !== "REGULAR" ? v.status : consulta.status;
        return {
          ...base,
          status,
          detalhe: [consulta.resumo, v?.texto].filter(Boolean).join(" — "),
          fonte: consulta.fonte,
          link: consulta.linkEmissao ?? link,
          consulta,
        };
      }
      if (up) return { ...base, ...up, fonte: "Upload (emitido no portal)", link: consulta.linkEmissao ?? link, consulta };
      return { ...base, status: consulta.status, detalhe: consulta.resumo, fonte: consulta.fonte, link: consulta.linkEmissao ?? link, consulta };
    }

    if (doc.modo === "API" && input.consultasCarregando) {
      return { ...base, status: "PENDENTE", detalhe: "Consultando…", fonte: "API", carregando: true };
    }
    if (doc.adapterComercial && input.consultasCarregando && !up) {
      return { ...base, status: "PENDENTE", detalhe: "Consultando…", fonte: "API", carregando: true };
    }

    if (up) return { ...base, ...up, fonte: "Upload" };

    if (doc.modo === "LINK") {
      return { ...base, status: "INDISPONIVEL", detalhe: "Sem API pública — emita pelo link oficial e anexe o PDF", fonte: "Link oficial" };
    }
    if (doc.multiplo && doc.modo === "UPLOAD") {
      return { ...base, status: "PENDENTE", detalhe: "Nenhum arquivo enviado", fonte: "Upload" };
    }
    return {
      ...base,
      status: doc.obrigatorio ? "PENDENTE" : "INDISPONIVEL",
      detalhe: doc.obrigatorio ? "Documento não enviado" : "Opcional — envie se exigido pelo edital/objeto",
      fonte: "Upload",
    };
  });
}

export function resumoChecklist(itens: ItemChecklist[]) {
  const total = itens.length;
  const cont = (s: StatusDocumento) => itens.filter((i) => i.status === s).length;
  const regulares = cont("REGULAR");
  return {
    total,
    regulares,
    pendentes: cont("PENDENTE"),
    irregulares: cont("IRREGULAR"),
    indisponiveis: cont("INDISPONIVEL"),
    percentual: total ? Math.round((regulares / total) * 100) : 0,
  };
}
