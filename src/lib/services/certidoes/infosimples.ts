import { fetchJson } from "@/lib/http";
import type { Empresa, ResultadoConsulta, StatusDocumento } from "@/lib/types";
import { toISODate } from "../cnpj/normalize";
import type { CertidaoId, CertidaoProvider } from "./types";

/**
 * InfoSimples — https://infosimples.com/consultas/
 * Padrão: POST https://api.infosimples.com/api/v2/consultas/{servico}
 *   body: token, cnpj, timeout
 *   resposta: { code, code_message, data: [...], site_receipts: [url_pdf] }
 *   code 200 = sucesso; 6xx = erros de negócio (ex.: 612 = sem dados).
 *
 * Os slugs dos serviços ficam neste mapa — confira-os no painel da sua conta.
 * Para CND estadual o slug varia por UF (ex.: "sefaz/sp/certidao-debitos");
 * configure em INFOSIMPLES_SERVICOS_ESTADUAIS no formato JSON {"SP":"sefaz/sp/..."}.
 */
const SERVICOS: Partial<Record<CertidaoId, string>> = {
  cnd_federal: "receita-federal/pgfn",
  crf_fgts: "caixa/regularidade",
  cndt: "tst/cndt",
};

interface InfoSimplesResponse {
  code: number;
  code_message: string;
  data?: Record<string, unknown>[];
  site_receipts?: string[];
  errors?: string[];
}

function servicosEstaduais(): Record<string, string> {
  try {
    return JSON.parse(process.env.INFOSIMPLES_SERVICOS_ESTADUAIS ?? "{}");
  } catch {
    return {};
  }
}

/** Extrai validade e situação de forma tolerante aos diferentes layouts de cada serviço. */
export function interpretarInfoSimples(data: Record<string, unknown>): { status: StatusDocumento; resumo: string; validade: string | null } {
  // Considera apenas VALORES textuais (as chaves, ex. "certidao_positiva", não podem influenciar).
  const flat = Object.values(data)
    .filter((v): v is string => typeof v === "string")
    .join(" | ")
    .toLowerCase();
  const validadeRaw =
    data["validade"] ?? data["validade_fim_data"] ?? data["data_validade"] ?? data["validade_data"] ?? data["data_fim_validade"];
  const validade = toISODate(validadeRaw);

  const cpen = /efeitos? de negativa/.test(flat);
  if (data["conseguiu_emitir_certidao_negativa"] === false || (/positiva/.test(flat) && !cpen) || flat.includes("irregular")) {
    return { status: "IRREGULAR", resumo: "Certidão POSITIVA / não foi possível emitir negativa", validade };
  }
  if (cpen) {
    return { status: "REGULAR", resumo: "Positiva com efeitos de negativa (CPEN)", validade };
  }
  if (data["conseguiu_emitir_certidao_negativa"] === true || flat.includes("negativa") || flat.includes("regular")) {
    return { status: "REGULAR", resumo: "Certidão negativa / situação regular", validade };
  }
  return { status: "PENDENTE", resumo: "Retorno sem situação conclusiva — confira o comprovante", validade };
}

export class InfoSimplesProvider implements CertidaoProvider {
  readonly nome = "InfoSimples";

  isConfigurado() {
    return Boolean(process.env.INFOSIMPLES_TOKEN);
  }

  private servico(id: CertidaoId, empresa: Empresa): string | undefined {
    if (id === "cnd_estadual") return servicosEstaduais()[empresa.endereco.uf];
    return SERVICOS[id];
  }

  suporta(id: CertidaoId, empresa: Empresa) {
    return Boolean(this.servico(id, empresa));
  }

  async consultar(id: CertidaoId, empresa: Empresa): Promise<ResultadoConsulta> {
    const servico = this.servico(id, empresa)!;
    const body = new URLSearchParams({ token: process.env.INFOSIMPLES_TOKEN!, cnpj: empresa.cnpj, timeout: "300" });
    const resp = await fetchJson<InfoSimplesResponse>(`https://api.infosimples.com/api/v2/consultas/${servico}`, {
      method: "POST",
      body,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeoutMs: 50_000, // certidões podem demorar; cabe no maxDuration de 60s da rota
      retries: 0,
    });

    if (resp.code !== 200 || !resp.data?.length) {
      throw new Error(`InfoSimples ${resp.code}: ${resp.code_message}${resp.errors?.length ? ` — ${resp.errors.join("; ")}` : ""}`);
    }
    const { status, resumo, validade } = interpretarInfoSimples(resp.data[0]);
    return {
      documentoId: id,
      status,
      resumo,
      validade,
      fonte: `InfoSimples (${servico})`,
      consultadoEm: new Date().toISOString(),
      comprovanteUrl: resp.site_receipts?.[0],
      detalhes: resp.data[0],
    };
  }
}
