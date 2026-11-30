import { mapBrasilApi, type BrasilApiCnpj } from "../../src/lib/services/cnpj/brasilapi";

/** Payload no formato da BrasilAPI (dados fictícios, CNPJ com DV válido). */
export const brasilApiFixture: BrasilApiCnpj = {
  cnpj: "11222333000181",
  razao_social: "CONSTRUTORA EXEMPLO DE OBRAS LTDA",
  nome_fantasia: "EXEMPLO OBRAS",
  descricao_situacao_cadastral: "ATIVA",
  data_situacao_cadastral: "2005-11-03",
  descricao_motivo_situacao_cadastral: "SEM MOTIVO",
  data_inicio_atividade: "2005-11-03",
  natureza_juridica: "Sociedade Empresária Limitada",
  porte: "DEMAIS",
  descricao_porte: "DEMAIS",
  capital_social: 1500000,
  opcao_pelo_simples: false,
  opcao_pelo_mei: false,
  identificador_matriz_filial: 1,
  cnae_fiscal: 4120400,
  cnae_fiscal_descricao: "Construção de edifícios",
  cnaes_secundarios: [
    { codigo: 4211101, descricao: "Construção de rodovias e ferrovias" },
    { codigo: 0, descricao: "" },
  ],
  descricao_tipo_de_logradouro: "AVENIDA",
  logradouro: "PAULISTA",
  numero: "1000",
  complemento: "CONJ 101",
  bairro: "BELA VISTA",
  municipio: "SAO PAULO",
  codigo_municipio_ibge: 3550308,
  uf: "SP",
  cep: "01310100",
  ddd_telefone_1: "1133334444",
  email: "CONTATO@EXEMPLO.COM.BR",
  qsa: [
    { nome_socio: "MARIA DA SILVA", qualificacao_socio: "Sócio-Administrador", cnpj_cpf_do_socio: "***123456**", data_entrada_sociedade: "2005-11-03" },
    { nome_socio: "JOÃO PEREIRA", qualificacao_socio: "Sócio", cnpj_cpf_do_socio: "***654321**", data_entrada_sociedade: "2010-01-15" },
  ],
};

export const empresaFixture = mapBrasilApi(brasilApiFixture);
