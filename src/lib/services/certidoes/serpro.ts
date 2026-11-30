import { fetchJson } from "@/lib/http";
import type { Empresa, ResultadoConsulta } from "@/lib/types";
import { toISODate } from "../cnpj/normalize";
import type { CertidaoId, CertidaoProvider } from "./types";

/**
 * Serpro — API Consulta CND (https://loja.serpro.gov.br/consultacnd)
 * Autenticação OAuth2 client_credentials (Consumer Key/Secret da loja Serpro).
 * Cobre a CND Federal (RFB/PGFN). Campos da resposta tratados de forma defensiva.
 */
const TOKEN_URL = "https://gateway.apiserpro.serpro.gov.br/token";
const CND_URL = "https://gateway.apiserpro.serpro.gov.br/consulta-cnd/v1/certidao";

let tokenCache: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  const basic = Buffer.from(`${process.env.SERPRO_CONSUMER_KEY}:${process.env.SERPRO_CONSUMER_SECRET}`).toString("base64");
  const r = await fetchJson<{ access_token: string; expires_in: number }>(TOKEN_URL, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    retries: 0,
  });
  tokenCache = { token: r.access_token, expiresAt: Date.now() + r.expires_in * 1000 };
  return r.access_token;
}

interface SerproCndResponse {
  Status?: number;
  Mensagens?: { Codigo?: string; Texto?: string }[];
  Certidao?: {
    TipoCertidao?: string;
    DataValidade?: string;
    DataEmissao?: string;
    CodigoControle?: string;
    Documento?: string; // PDF em base64
  };
}

export class SerproProvider implements CertidaoProvider {
  readonly nome = "Serpro";

  isConfigurado() {
    return Boolean(process.env.SERPRO_CONSUMER_KEY && process.env.SERPRO_CONSUMER_SECRET);
  }

  suporta(id: CertidaoId) {
    return id === "cnd_federal";
  }

  async consultar(id: CertidaoId, empresa: Empresa): Promise<ResultadoConsulta> {
    const token = await getToken();
    const r = await fetchJson<SerproCndResponse>(CND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ TipoContribuinte: 1, ContribuinteConsulta: empresa.cnpj, CodigoIdentificacao: "9001", GerarCertidaoPdf: true }),
      timeoutMs: 30_000,
      retries: 0,
    });
    const tipo = (r.Certidao?.TipoCertidao ?? "").toLowerCase();
    const regular = tipo.includes("negativa");
    return {
      documentoId: id,
      status: r.Certidao ? (regular ? "REGULAR" : "IRREGULAR") : "PENDENTE",
      resumo: r.Certidao?.TipoCertidao ?? r.Mensagens?.map((m) => m.Texto).join("; ") ?? "Sem certidão emitida",
      validade: toISODate(r.Certidao?.DataValidade),
      fonte: "Serpro — Consulta CND",
      consultadoEm: new Date().toISOString(),
      comprovanteUrl: r.Certidao?.Documento ? `data:application/pdf;base64,${r.Certidao.Documento}` : undefined,
    };
  }
}
