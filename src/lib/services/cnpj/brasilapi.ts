import { fetchJson } from "@/lib/http";
import type { Empresa } from "@/lib/types";
import { buildSocio, formatCnae, nullIfEmpty, onlyDigits, toISODate, toUF } from "./normalize";

/** Formato bruto (parcial) de https://brasilapi.com.br/api/cnpj/v1/{cnpj} */
export interface BrasilApiCnpj {
  cnpj: string;
  razao_social: string;
  nome_fantasia: string | null;
  descricao_situacao_cadastral: string;
  data_situacao_cadastral: string | null;
  descricao_motivo_situacao_cadastral: string | null;
  data_inicio_atividade: string | null;
  natureza_juridica: string;
  porte: string | null;
  descricao_porte?: string | null;
  capital_social: number | null;
  opcao_pelo_simples: boolean | null;
  opcao_pelo_mei: boolean | null;
  identificador_matriz_filial: number;
  cnae_fiscal: number;
  cnae_fiscal_descricao: string;
  cnaes_secundarios: { codigo: number; descricao: string }[];
  descricao_tipo_de_logradouro?: string | null;
  logradouro: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  municipio: string;
  codigo_municipio_ibge?: number | null;
  uf: string;
  cep: string;
  ddd_telefone_1: string | null;
  email: string | null;
  qsa: {
    nome_socio: string;
    qualificacao_socio: string;
    cnpj_cpf_do_socio: string | null;
    data_entrada_sociedade: string | null;
    faixa_etaria?: string | null;
    nome_representante_legal?: string | null;
  }[];
}

export async function fetchBrasilApi(cnpj: string): Promise<Empresa> {
  const raw = await fetchJson<BrasilApiCnpj>(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
    timeoutMs: 8_000,
    retries: 1,
  });
  return mapBrasilApi(raw);
}

export function mapBrasilApi(raw: BrasilApiCnpj): Empresa {
  const tipoLogradouro = nullIfEmpty(raw.descricao_tipo_de_logradouro);
  return {
    cnpj: onlyDigits(raw.cnpj).padStart(14, "0"),
    razaoSocial: raw.razao_social,
    nomeFantasia: nullIfEmpty(raw.nome_fantasia),
    situacaoCadastral: raw.descricao_situacao_cadastral,
    dataSituacaoCadastral: toISODate(raw.data_situacao_cadastral),
    motivoSituacao: nullIfEmpty(raw.descricao_motivo_situacao_cadastral),
    dataAbertura: toISODate(raw.data_inicio_atividade),
    naturezaJuridica: raw.natureza_juridica,
    porte: nullIfEmpty(raw.descricao_porte ?? raw.porte),
    capitalSocial: raw.capital_social ?? null,
    optanteSimples: raw.opcao_pelo_simples ?? null,
    optanteMei: raw.opcao_pelo_mei ?? null,
    matriz: raw.identificador_matriz_filial === 1,
    cnaePrincipal: { codigo: formatCnae(raw.cnae_fiscal), descricao: raw.cnae_fiscal_descricao },
    cnaesSecundarios: (raw.cnaes_secundarios ?? [])
      .filter((c) => c.codigo && c.codigo !== 0)
      .map((c) => ({ codigo: formatCnae(c.codigo), descricao: c.descricao })),
    endereco: {
      logradouro: [tipoLogradouro, raw.logradouro].filter(Boolean).join(" "),
      numero: raw.numero || "S/N",
      complemento: nullIfEmpty(raw.complemento),
      bairro: raw.bairro,
      municipio: raw.municipio,
      codigoIbge: raw.codigo_municipio_ibge ? String(raw.codigo_municipio_ibge) : null,
      uf: toUF(raw.uf),
      cep: onlyDigits(raw.cep),
    },
    telefone: nullIfEmpty(raw.ddd_telefone_1),
    email: nullIfEmpty(raw.email)?.toLowerCase() ?? null,
    qsa: (raw.qsa ?? []).map((s) =>
      buildSocio({
        nome: s.nome_socio,
        qualificacao: s.qualificacao_socio,
        cpfCnpjMascarado: nullIfEmpty(s.cnpj_cpf_do_socio),
        dataEntrada: toISODate(s.data_entrada_sociedade),
        faixaEtaria: nullIfEmpty(s.faixa_etaria),
        representanteLegal: nullIfEmpty(s.nome_representante_legal),
      }),
    ),
    inscricoesEstaduais: [],
    fonte: "BrasilAPI",
  };
}
