/** Tipos de domínio compartilhados entre servidor e cliente. */

export type UF =
  | "AC" | "AL" | "AP" | "AM" | "BA" | "CE" | "DF" | "ES" | "GO" | "MA" | "MT" | "MS" | "MG" | "PA"
  | "PB" | "PR" | "PE" | "PI" | "RJ" | "RN" | "RS" | "RO" | "RR" | "SC" | "SP" | "SE" | "TO";

export interface Socio {
  nome: string;
  qualificacao: string;
  cpfCnpjMascarado: string | null;
  dataEntrada: string | null;
  faixaEtaria?: string | null;
  representanteLegal?: string | null;
  /** true se a qualificação indica poder de administração (sócio-administrador, diretor, presidente...). */
  administrador: boolean;
}

export interface InscricaoEstadual {
  numero: string;
  uf: string;
  ativa: boolean;
}

export interface Empresa {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  situacaoCadastral: string;
  dataSituacaoCadastral: string | null;
  motivoSituacao: string | null;
  dataAbertura: string | null;
  naturezaJuridica: string;
  porte: string | null;
  capitalSocial: number | null;
  optanteSimples: boolean | null;
  optanteMei: boolean | null;
  matriz: boolean;
  cnaePrincipal: { codigo: string; descricao: string };
  cnaesSecundarios: { codigo: string; descricao: string }[];
  endereco: {
    logradouro: string;
    numero: string;
    complemento: string | null;
    bairro: string;
    municipio: string;
    codigoIbge: string | null;
    uf: UF;
    cep: string;
  };
  telefone: string | null;
  email: string | null;
  qsa: Socio[];
  inscricoesEstaduais: InscricaoEstadual[];
  fonte: "BrasilAPI" | "ReceitaWS" | "CNPJ.ws";
}

/**
 * Status padronizados (badges):
 *  REGULAR      → verde   (nada consta / certidão válida)
 *  PENDENTE     → amarelo (ação do usuário: emitir, enviar, renovar, vence em breve)
 *  IRREGULAR    → vermelho (consta sanção / certidão positiva / documento vencido)
 *  INDISPONIVEL → cinza   (sem API pública aberta — usar link de emissão)
 */
export type StatusDocumento = "REGULAR" | "PENDENTE" | "IRREGULAR" | "INDISPONIVEL";

export interface ResultadoConsulta {
  /** Id do documento no catálogo (src/lib/domain/documentos.ts). */
  documentoId: string;
  status: StatusDocumento;
  /** Texto curto exibido abaixo do badge. */
  resumo: string;
  fonte: string;
  consultadoEm: string;
  /** Link oficial para emissão/conferência manual. */
  linkEmissao?: string;
  /** URL do PDF/comprovante quando a API retornar (ex.: InfoSimples site_receipts). */
  comprovanteUrl?: string;
  validade?: string | null;
  detalhes?: Record<string, unknown>;
  registros?: SancaoRegistro[];
}

export interface SancaoRegistro {
  cadastro: "CEIS" | "CNEP" | "TCU" | "CNJ" | "CADIN";
  tipoSancao: string;
  orgaoSancionador: string;
  dataInicio: string | null;
  dataFim: string | null;
  fundamentacao: string | null;
  processo: string | null;
}
