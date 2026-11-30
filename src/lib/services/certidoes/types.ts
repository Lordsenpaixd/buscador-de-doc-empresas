import type { Empresa, ResultadoConsulta } from "@/lib/types";

/** Documentos que podem ser obtidos por adapters comerciais. */
export type CertidaoId = "cnd_federal" | "cnd_estadual" | "crf_fgts" | "cndt";

/**
 * Contrato de um provedor de certidões. Para adicionar um novo fornecedor
 * (ex.: Serpro, InfoSimples, NetSpeed, API própria com RPA), implemente esta
 * interface e registre-o em `./index.ts`.
 */
export interface CertidaoProvider {
  readonly nome: string;
  isConfigurado(): boolean;
  suporta(id: CertidaoId, empresa: Empresa): boolean;
  consultar(id: CertidaoId, empresa: Empresa): Promise<ResultadoConsulta>;
}
