import type { StatusDocumento } from "@/lib/types";
import { diffDays, formatDateBR, todayISO } from "@/lib/utils";

/** Antecedência (dias) para alerta amarelo de vencimento. */
export const ALERTA_VENCIMENTO_DIAS = 15;

export interface AvaliacaoValidade {
  status: StatusDocumento;
  diasRestantes: number | null;
  texto: string;
}

export function avaliarValidade(dataValidade: string | null | undefined, hoje = todayISO()): AvaliacaoValidade {
  if (!dataValidade) return { status: "REGULAR", diasRestantes: null, texto: "Sem data de validade" };
  const dias = diffDays(hoje, dataValidade);
  if (dias < 0) return { status: "IRREGULAR", diasRestantes: dias, texto: `Vencido em ${formatDateBR(dataValidade)}` };
  if (dias === 0) return { status: "PENDENTE", diasRestantes: 0, texto: "Vence hoje" };
  if (dias <= ALERTA_VENCIMENTO_DIAS) return { status: "PENDENTE", diasRestantes: dias, texto: `Vence em ${dias} dia(s) — ${formatDateBR(dataValidade)}` };
  return { status: "REGULAR", diasRestantes: dias, texto: `Válido até ${formatDateBR(dataValidade)}` };
}
