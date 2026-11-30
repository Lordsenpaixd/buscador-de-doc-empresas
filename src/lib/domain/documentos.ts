import type { Empresa } from "@/lib/types";
import { linkCndMunicipal, linkInscricaoMunicipal, PORTAIS_FEDERAIS, SEFAZ_CND, TJ_FALENCIA } from "./portais";

/**
 * CATÁLOGO DE DOCUMENTOS DE HABILITAÇÃO — Lei nº 14.133/2021
 * Fonte única de verdade usada pela interface, pelo checklist, pelo dossiê ZIP
 * e (futuramente) pelo seed do banco de dados (tabela `TipoDocumento`).
 */

export type GrupoId = "A" | "B" | "C" | "D" | "E" | "F";

/**
 * API       → obtido automaticamente por API pública/comercial
 * LINK      → sem API aberta (CAPTCHA / certificado digital): link direto de emissão + upload do PDF emitido
 * UPLOAD    → documento interno da empresa
 * GERADO    → gerado pelo sistema em PDF (declarações, ofícios)
 * CALCULO   → calculado pelo sistema (índices contábeis)
 */
export type ModoObtencao = "API" | "LINK" | "UPLOAD" | "GERADO" | "CALCULO";

export type Finalidade = "LICITACAO" | "ADITIVO" | "PRORROGACAO_ARP";

export interface TipoDocumento {
  id: string;
  grupo: GrupoId;
  nome: string;
  descricao: string;
  fundamento: string;
  modo: ModoObtencao;
  /** Quando há API comercial configurável (InfoSimples/Serpro), o modo efetivo vira API. */
  adapterComercial?: boolean;
  /** Validade padrão (dias) sugerida ao fazer upload, quando o documento não informa. */
  validadeDias?: number;
  obrigatorio: boolean;
  /** Pode haver vários arquivos (ex.: atestados, documentos dos sócios). */
  multiplo?: boolean;
  finalidades: Finalidade[];
  /** Pasta no dossiê ZIP. */
  pasta: string;
  link?: (e: Empresa) => string;
  observacao?: (e: Empresa) => string | undefined;
}

export interface Grupo {
  id: GrupoId;
  titulo: string;
  fundamento: string;
  pasta: string;
}

export const GRUPOS: Grupo[] = [
  { id: "A", titulo: "Habilitação Jurídica", fundamento: "Art. 66", pasta: "01_Habilitacao_Juridica" },
  { id: "B", titulo: "Habilitação Fiscal, Social e Trabalhista", fundamento: "Art. 68", pasta: "02_Habilitacao_Fiscal_Social_Trabalhista" },
  { id: "C", titulo: "Qualificação Econômico-Financeira", fundamento: "Art. 69", pasta: "03_Qualificacao_Economico_Financeira" },
  { id: "D", titulo: "Qualificação Técnica e Declarações", fundamento: "Arts. 63 e 67", pasta: "04_Qualificacao_Tecnica_e_Declaracoes" },
  { id: "E", titulo: "Idoneidade e Sanções", fundamento: "Art. 91, §4º", pasta: "05_Consultas_Idoneidade_Sancoes" },
  { id: "F", titulo: "Renovação de Contrato / Prorrogação de ARP", fundamento: "Arts. 84 e 107", pasta: "06_Renovacao_Prorrogacao" },
];

const TODAS: Finalidade[] = ["LICITACAO", "ADITIVO", "PRORROGACAO_ARP"];
const SO_LICITACAO: Finalidade[] = ["LICITACAO"];
const RENOVACAO: Finalidade[] = ["ADITIVO", "PRORROGACAO_ARP"];

const pasta = (g: GrupoId) => GRUPOS.find((x) => x.id === g)!.pasta;

export const DOCUMENTOS: TipoDocumento[] = [
  // ───────────── A. HABILITAÇÃO JURÍDICA ─────────────
  {
    id: "cartao_cnpj", grupo: "A", modo: "API", obrigatorio: true, finalidades: TODAS, pasta: pasta("A"),
    nome: "Comprovante de Inscrição e Situação Cadastral (Cartão CNPJ)",
    descricao: "Dados cadastrais obtidos da base da RFB. O sistema gera um espelho em PDF; para o comprovante oficial use o link.",
    fundamento: "Art. 68, I",
    link: (e) => PORTAIS_FEDERAIS.cartaoCnpj(e.cnpj),
  },
  {
    id: "contrato_social", grupo: "A", modo: "UPLOAD", obrigatorio: true, finalidades: TODAS, pasta: pasta("A"),
    nome: "Ato Constitutivo / Contrato Social / Estatuto Consolidado",
    descricao: "Última alteração consolidada, registrada na Junta Comercial ou Cartório. O QSA da RFB é exibido para conferência.",
    fundamento: "Art. 66",
  },
  {
    id: "docs_socios", grupo: "A", modo: "UPLOAD", obrigatorio: true, multiplo: true, finalidades: TODAS, pasta: pasta("A"),
    nome: "Documento de identificação dos sócios/administradores (RG/CPF/CNH)",
    descricao: "Documento com foto do(s) administrador(es) e do representante que assinará a proposta/contrato.",
    fundamento: "Art. 66",
  },
  {
    id: "inscricao_estadual", grupo: "A", modo: "API", obrigatorio: false, finalidades: TODAS, pasta: pasta("A"),
    nome: "Inscrição Estadual (SINTEGRA / CCC)",
    descricao: "Consultada via CNPJ.ws. Comprovante oficial no SINTEGRA da UF ou no Cadastro Centralizado de Contribuintes (CCC).",
    fundamento: "Art. 68, II",
    link: () => PORTAIS_FEDERAIS.ccc,
  },
  {
    id: "inscricao_municipal", grupo: "A", modo: "LINK", obrigatorio: false, finalidades: TODAS, pasta: pasta("A"),
    nome: "Inscrição Municipal (Cadastro Mobiliário)",
    descricao: "Obrigatória para prestadores de serviço (ISS). Emitida no portal da prefeitura da sede.",
    fundamento: "Art. 68, II",
    link: linkInscricaoMunicipal,
  },

  // ───────────── B. FISCAL, SOCIAL E TRABALHISTA ─────────────
  {
    id: "cnd_federal", grupo: "B", modo: "LINK", adapterComercial: true, validadeDias: 180, obrigatorio: true, finalidades: TODAS, pasta: pasta("B"),
    nome: "CND Tributos Federais e Dívida Ativa da União (RFB/PGFN — inclui INSS)",
    descricao: "Certidão conjunta RFB/PGFN, abrange contribuições previdenciárias (Portaria Conjunta RFB/PGFN nº 1.751/2014).",
    fundamento: "Art. 68, III",
    link: () => PORTAIS_FEDERAIS.cndFederal,
  },
  {
    id: "cnd_estadual", grupo: "B", modo: "LINK", adapterComercial: true, validadeDias: 60, obrigatorio: true, finalidades: TODAS, pasta: pasta("B"),
    nome: "Certidão Negativa de Débitos Estaduais (SEFAZ da sede)",
    descricao: "Emitida pela Secretaria da Fazenda do estado da sede do CNPJ. Validade varia por UF (30 a 180 dias).",
    fundamento: "Art. 68, III",
    link: (e) => SEFAZ_CND[e.endereco.uf].url,
    observacao: (e) => SEFAZ_CND[e.endereco.uf].obs,
  },
  {
    id: "cnd_municipal", grupo: "B", modo: "LINK", validadeDias: 90, obrigatorio: true, finalidades: TODAS, pasta: pasta("B"),
    nome: "Certidão Negativa de Débitos Municipais (Prefeitura da sede)",
    descricao: "Não há base nacional: o link abre a busca parametrizada pela prefeitura da sede.",
    fundamento: "Art. 68, III",
    link: linkCndMunicipal,
  },
  {
    id: "crf_fgts", grupo: "B", modo: "LINK", adapterComercial: true, validadeDias: 30, obrigatorio: true, finalidades: TODAS, pasta: pasta("B"),
    nome: "Certificado de Regularidade do FGTS (CRF — Caixa)",
    descricao: "Validade de 30 dias. Emitido no portal da Caixa (consulta por CNPJ, com CAPTCHA).",
    fundamento: "Art. 68, IV",
    link: () => PORTAIS_FEDERAIS.crfFgts,
  },
  {
    id: "cndt", grupo: "B", modo: "LINK", adapterComercial: true, validadeDias: 180, obrigatorio: true, finalidades: TODAS, pasta: pasta("B"),
    nome: "Certidão Negativa de Débitos Trabalhistas (CNDT — TST)",
    descricao: "Validade de 180 dias (Lei nº 12.440/2011).",
    fundamento: "Art. 68, V",
    link: () => PORTAIS_FEDERAIS.cndt,
  },

  // ───────────── C. ECONÔMICO-FINANCEIRA ─────────────
  {
    id: "balanco_dre", grupo: "C", modo: "UPLOAD", obrigatorio: true, multiplo: true, finalidades: SO_LICITACAO, pasta: pasta("C"),
    nome: "Balanço Patrimonial e DRE dos 2 últimos exercícios sociais",
    descricao: "Com termos de abertura/encerramento e recibo do SPED ECD. Empresas com < 2 anos: balanço de abertura (Art. 69, §6º).",
    fundamento: "Art. 69, I",
  },
  {
    id: "certidao_falencia", grupo: "C", modo: "LINK", validadeDias: 90, obrigatorio: true, finalidades: SO_LICITACAO, pasta: pasta("C"),
    nome: "Certidão Negativa de Falência e Recuperação Judicial",
    descricao: "Expedida pelo distribuidor do Tribunal de Justiça da sede. Validade usual: 90 dias ou a indicada no documento/edital.",
    fundamento: "Art. 69, II",
    link: (e) => TJ_FALENCIA[e.endereco.uf],
  },
  {
    id: "indices_contabeis", grupo: "C", modo: "CALCULO", obrigatorio: true, finalidades: SO_LICITACAO, pasta: pasta("C"),
    nome: "Índices Contábeis (LG, LC, SG) e Patrimônio Líquido",
    descricao: "Calculados a partir do balanço. Usualmente exigido resultado > 1,00 ou PL mínimo de até 10% do valor estimado.",
    fundamento: "Art. 69, §§1º e 4º",
  },

  // ───────────── D. TÉCNICA E DECLARAÇÕES ─────────────
  {
    id: "atestados_capacidade", grupo: "D", modo: "UPLOAD", obrigatorio: true, multiplo: true, finalidades: SO_LICITACAO, pasta: pasta("D"),
    nome: "Atestados de Capacidade Técnica",
    descricao: "Emitidos por pessoas jurídicas de direito público ou privado. Categorize por objeto para reaproveitar em editais similares.",
    fundamento: "Art. 67, II",
  },
  {
    id: "registro_conselho", grupo: "D", modo: "UPLOAD", validadeDias: 365, obrigatorio: false, finalidades: TODAS, pasta: pasta("D"),
    nome: "Registro em Conselho de Classe (CREA, CAU, CRA, CRF, CRQ...)",
    descricao: "Certidão de registro e quitação da pessoa jurídica e do responsável técnico, quando exigido pelo objeto.",
    fundamento: "Art. 67, V",
  },
  {
    id: "decl_menor", grupo: "D", modo: "GERADO", obrigatorio: true, finalidades: TODAS, pasta: pasta("D"),
    nome: "Declaração de que não emprega menor",
    descricao: "Cumprimento do disposto no inciso XXXIII do art. 7º da Constituição Federal.",
    fundamento: "Art. 68, VI",
  },
  {
    id: "decl_pcd", grupo: "D", modo: "GERADO", obrigatorio: true, finalidades: TODAS, pasta: pasta("D"),
    nome: "Declaração de reserva de cargos para PcD e reabilitados da Previdência",
    descricao: "Cumprimento das exigências de reserva de cargos previstas em lei (Lei nº 8.213/1991, art. 93).",
    fundamento: "Art. 63, IV",
  },
  {
    id: "decl_custos", grupo: "D", modo: "GERADO", obrigatorio: true, finalidades: SO_LICITACAO, pasta: pasta("D"),
    nome: "Declaração de integralidade dos custos da proposta",
    descricao: "Proposta compreende a integralidade dos custos para atendimento dos direitos trabalhistas.",
    fundamento: "Art. 63, §1º",
  },
  {
    id: "decl_fatos_impeditivos", grupo: "D", modo: "GERADO", obrigatorio: true, finalidades: TODAS, pasta: pasta("D"),
    nome: "Declaração de inexistência de fatos impeditivos",
    descricao: "Inexistência de fatos impeditivos à habilitação e ciência da obrigação de declarar ocorrências posteriores.",
    fundamento: "Arts. 14 e 63, I",
  },

  // ───────────── E. IDONEIDADE / SANÇÕES ─────────────
  {
    id: "ceis", grupo: "E", modo: "API", obrigatorio: true, finalidades: TODAS, pasta: pasta("E"),
    nome: "CEIS — Cadastro Nacional de Empresas Inidôneas e Suspensas",
    descricao: "Consulta automática via API do Portal da Transparência (CGU).",
    fundamento: "Art. 91, §4º",
    link: () => PORTAIS_FEDERAIS.ceis,
  },
  {
    id: "cnep", grupo: "E", modo: "API", obrigatorio: true, finalidades: TODAS, pasta: pasta("E"),
    nome: "CNEP — Cadastro Nacional de Empresas Punidas",
    descricao: "Sanções da Lei Anticorrupção (Lei nº 12.846/2013). Consulta via API do Portal da Transparência.",
    fundamento: "Art. 91, §4º",
    link: () => PORTAIS_FEDERAIS.cnep,
  },
  {
    id: "tcu_inidoneos", grupo: "E", modo: "API", obrigatorio: true, finalidades: TODAS, pasta: pasta("E"),
    nome: "TCU — Lista de Licitantes Inidôneos",
    descricao: "Consulta via API pública de Certidões do TCU (certidão consolidada).",
    fundamento: "Art. 91, §4º; Lei nº 8.443/1992, art. 46",
    link: () => PORTAIS_FEDERAIS.certidaoConsolidadaTcu,
  },
  {
    id: "cnj_improbidade", grupo: "E", modo: "API", obrigatorio: true, finalidades: TODAS, pasta: pasta("E"),
    nome: "CNJ — Condenações Cíveis por Ato de Improbidade Administrativa",
    descricao: "Consultado via certidão consolidada do TCU (inclui o CNIA/CNJ).",
    fundamento: "Lei nº 8.429/1992, art. 12",
    link: () => PORTAIS_FEDERAIS.cnjImprobidade,
  },
  {
    id: "cadin", grupo: "E", modo: "LINK", obrigatorio: false, finalidades: RENOVACAO, pasta: pasta("E"),
    nome: "CADIN — Cadastro Informativo de Créditos não Quitados",
    descricao: "Consulta exige login gov.br/e-CAC. Obrigatória antes de pagamentos e contratações (Lei nº 10.522/2002, art. 6º).",
    fundamento: "Lei nº 10.522/2002",
    link: () => PORTAIS_FEDERAIS.cadin,
  },

  // ───────────── F. RENOVAÇÃO / PRORROGAÇÃO ─────────────
  {
    id: "oficio_prorrogacao", grupo: "F", modo: "GERADO", obrigatorio: true, finalidades: RENOVACAO, pasta: pasta("F"),
    nome: "Ofício de Manifestação de Interesse na Prorrogação / Aceite",
    descricao: "Gerado com os dados da empresa para Termo Aditivo (Art. 107) ou Prorrogação de ARP (Art. 84).",
    fundamento: "Arts. 84 e 107",
  },
  {
    id: "garantia_contratual", grupo: "F", modo: "UPLOAD", obrigatorio: false, finalidades: ["ADITIVO"], pasta: pasta("F"),
    nome: "Garantia contratual renovada/endossada",
    descricao: "Endosso da apólice de seguro-garantia, fiança ou caução para o novo período (quando exigida no contrato).",
    fundamento: "Arts. 96 a 98",
  },
  {
    id: "pesquisa_precos", grupo: "F", modo: "UPLOAD", obrigatorio: false, finalidades: RENOVACAO, pasta: pasta("F"),
    nome: "Comprovação de vantajosidade / planilha de preços atualizada",
    descricao: "Subsidia a comprovação de que os preços continuam vantajosos (condição para prorrogar a ARP e o contrato).",
    fundamento: "Arts. 84 e 107",
  },
];

export const DOCUMENTOS_POR_ID = Object.fromEntries(DOCUMENTOS.map((d) => [d.id, d])) as Record<string, TipoDocumento>;

export function documentosDoGrupo(grupo: GrupoId, finalidade?: Finalidade) {
  return DOCUMENTOS.filter((d) => d.grupo === grupo && (!finalidade || d.finalidades.includes(finalidade)));
}

/** Checklists específicos do módulo F (exibidos como roteiro de conferência). */
export const ROTEIRO_RENOVACAO: Record<"ADITIVO" | "PRORROGACAO_ARP", { titulo: string; fundamento: string; itens: string[] }> = {
  ADITIVO: {
    titulo: "Termo Aditivo de Prorrogação de Contrato",
    fundamento: "Art. 107 da Lei nº 14.133/2021",
    itens: [
      "Contrato de serviço ou fornecimento CONTÍNUO, com prorrogação prevista no edital/contrato (Art. 107).",
      "Vigência total não ultrapassa 10 anos (Art. 107).",
      "Manifestação formal de interesse do contratado (ofício gerado pelo sistema).",
      "Atestado de que os preços e condições permanecem vantajosos para a Administração (Art. 107).",
      "Manutenção de TODAS as condições de habilitação (Art. 92, XVI): CND Federal, Estadual, Municipal, FGTS e CNDT válidas.",
      "Consultas CEIS, CNEP, TCU e CNJ sem registros impeditivos (Art. 91, §4º).",
      "Garantia contratual endossada para o novo período, se houver (Arts. 96 a 98).",
      "Pedido de reajuste/repactuação, se cabível, protocolado ANTES da assinatura do aditivo (evita preclusão).",
    ],
  },
  PRORROGACAO_ARP: {
    titulo: "Prorrogação de Ata de Registro de Preços",
    fundamento: "Art. 84 da Lei nº 14.133/2021",
    itens: [
      "Vigência da ata de 1 ano, prorrogável por IGUAL período (limite 1 + 1 ano) (Art. 84).",
      "Prorrogação prevista no edital e formalizada antes do término da vigência.",
      "Comprovação de que o preço registrado permanece vantajoso (Art. 84, caput).",
      "Manifestação de interesse / aceite do fornecedor (ofício gerado pelo sistema).",
      "Manutenção das condições de habilitação: regularidade fiscal, FGTS e trabalhista.",
      "Consultas CEIS, CNEP, TCU e CNJ sem registros impeditivos.",
      "Quantitativos: verifique no edital/regulamento do órgão se são renovados na prorrogação (ponto controvertido; no âmbito federal, ver Decreto nº 11.462/2023).",
    ],
  },
};
