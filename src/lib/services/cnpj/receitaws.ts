import { fetchJson, fetchJsonp, HttpError, IS_BROWSER } from "@/lib/http";
import type { Empresa } from "@/lib/types";
import { buildSocio, nullIfEmpty, onlyDigits, toISODate, toUF } from "./normalize";

/** Formato bruto (parcial) de https://receitaws.com.br/v1/cnpj/{cnpj} */
interface ReceitaWsCnpj {
  status: "OK" | "ERROR";
  message?: string;
  cnpj: string;
  nome: string;
  fantasia: string;
  situacao: string;
  data_situacao: string;
  motivo_situacao: string;
  abertura: string;
  natureza_juridica: string;
  porte: string;
  capital_social: string;
  tipo: string;
  atividade_principal: { code: string; text: string }[];
  atividades_secundarias: { code: string; text: string }[];
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  municipio: string;
  uf: string;
  cep: string;
  telefone: string;
  email: string;
  qsa: { nome: string; qual: string; nome_rep_legal?: string; qual_rep_legal?: string }[];
  simples?: { optante: boolean };
  simei?: { optante: boolean };
}

export async function fetchReceitaWs(cnpj: string): Promise<Empresa> {
  const url = `https://receitaws.com.br/v1/cnpj/${cnpj}`;
  const raw = IS_BROWSER
    ? await fetchJsonp<ReceitaWsCnpj>(url) // sem CORS: JSONP no modo estático
    : await fetchJson<ReceitaWsCnpj>(url, { timeoutMs: 10_000, retries: 0 });
  if (raw.status === "ERROR") {
    throw new HttpError(raw.message ?? "CNPJ não encontrado na ReceitaWS", 404, "receitaws.com.br");
  }
  const principal = raw.atividade_principal?.[0];
  return {
    cnpj: onlyDigits(raw.cnpj),
    razaoSocial: raw.nome,
    nomeFantasia: nullIfEmpty(raw.fantasia),
    situacaoCadastral: raw.situacao,
    dataSituacaoCadastral: toISODate(raw.data_situacao),
    motivoSituacao: nullIfEmpty(raw.motivo_situacao),
    dataAbertura: toISODate(raw.abertura),
    naturezaJuridica: raw.natureza_juridica,
    porte: nullIfEmpty(raw.porte),
    capitalSocial: raw.capital_social ? Number(raw.capital_social) : null,
    optanteSimples: raw.simples?.optante ?? null,
    optanteMei: raw.simei?.optante ?? null,
    matriz: raw.tipo?.toUpperCase() === "MATRIZ",
    cnaePrincipal: { codigo: principal?.code ?? "", descricao: principal?.text ?? "" },
    cnaesSecundarios: (raw.atividades_secundarias ?? [])
      .filter((a) => a.code && a.code !== "00.00-0-00")
      .map((a) => ({ codigo: a.code, descricao: a.text })),
    endereco: {
      logradouro: raw.logradouro,
      numero: raw.numero || "S/N",
      complemento: nullIfEmpty(raw.complemento),
      bairro: raw.bairro,
      municipio: raw.municipio,
      codigoIbge: null,
      uf: toUF(raw.uf),
      cep: onlyDigits(raw.cep),
    },
    telefone: nullIfEmpty(raw.telefone),
    email: nullIfEmpty(raw.email)?.toLowerCase() ?? null,
    qsa: (raw.qsa ?? []).map((s) =>
      buildSocio({
        nome: s.nome,
        qualificacao: s.qual.replace(/^\d+-/, ""),
        cpfCnpjMascarado: null,
        dataEntrada: null,
        representanteLegal: nullIfEmpty(s.nome_rep_legal),
      }),
    ),
    inscricoesEstaduais: [],
    fonte: "ReceitaWS",
  };
}
