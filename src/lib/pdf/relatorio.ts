import { formatCnpj } from "@/lib/cnpj";
import { DOCUMENTOS_POR_ID, GRUPOS } from "@/lib/domain/documentos";
import type { ResultadoIndices } from "@/lib/domain/indices";
import type { Empresa, StatusDocumento } from "@/lib/types";
import { formatBRL } from "@/lib/utils";
import { COLORS, PdfBuilder } from "./builder";

export interface LinhaChecklist {
  documentoId: string;
  status: StatusDocumento;
  detalhe: string;
}

const COR: Record<StatusDocumento, typeof COLORS.green> = {
  REGULAR: COLORS.green,
  PENDENTE: COLORS.yellow,
  IRREGULAR: COLORS.red,
  INDISPONIVEL: COLORS.gray,
};
const ROTULO: Record<StatusDocumento, string> = {
  REGULAR: "REGULAR",
  PENDENTE: "PENDENTE",
  IRREGULAR: "IRREGULAR",
  INDISPONIVEL: "VIA LINK",
};

/** Relatório-resumo de habilitação (primeira peça do dossiê). */
export async function gerarRelatorioHabilitacao(
  e: Empresa,
  linhas: LinhaChecklist[],
  indices?: ResultadoIndices | null,
  titulo = "RELATÓRIO DE HABILITAÇÃO",
): Promise<Uint8Array> {
  const pdf = await PdfBuilder.create({ title: `${titulo} — ${e.razaoSocial}`, footer: "DocLicita — Relatório de Habilitação (Lei nº 14.133/2021)" });

  pdf.text(titulo, { bold: true, size: 16, color: COLORS.primary, spacingAfter: 2 });
  pdf.text(`${e.razaoSocial} — CNPJ ${formatCnpj(e.cnpj)}`, { bold: true, size: 11, spacingAfter: 0 });
  pdf.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, { size: 9, color: COLORS.muted, spacingAfter: 8 });

  const cont = (s: StatusDocumento) => linhas.filter((l) => l.status === s).length;
  pdf.text(
    `Regulares: ${cont("REGULAR")}   •   Pendentes: ${cont("PENDENTE")}   •   Irregulares: ${cont("IRREGULAR")}   •   Via link: ${cont("INDISPONIVEL")}`,
    { size: 10, spacingAfter: 6 },
  );
  pdf.rule();

  for (const g of GRUPOS) {
    const doGrupo = linhas.filter((l) => DOCUMENTOS_POR_ID[l.documentoId]?.grupo === g.id);
    if (!doGrupo.length) continue;
    pdf.heading(`${g.id}. ${g.titulo} (${g.fundamento})`, 11.5);
    for (const l of doGrupo) {
      const doc = DOCUMENTOS_POR_ID[l.documentoId];
      pdf.statusRow(`${doc.nome} — ${doc.fundamento}`, ROTULO[l.status], COR[l.status], l.detalhe);
    }
    pdf.space(6);
  }

  if (indices) {
    pdf.rule();
    pdf.heading("Índices contábeis (Art. 69)", 11.5);
    pdf.keyValues([
      ...indices.indices.map((i): [string, string] => [
        `${i.nome} (${i.id})`,
        `${i.valor == null ? "indeterminado" : i.valor.toFixed(2).replace(".", ",")} — ${i.atende == null ? "n/d" : i.atende ? "ATENDE" : "NÃO ATENDE"}   [${i.formula}]`,
      ]),
      ["Patrimônio Líquido", `${formatBRL(indices.patrimonioLiquido.apresentado)}${indices.patrimonioLiquido.exigido != null ? ` (mínimo exigido: ${formatBRL(indices.patrimonioLiquido.exigido)})` : ""}`],
    ]);
    for (const a of indices.alertas) pdf.text(`! ${a}`, { size: 9, color: COLORS.yellow, spacingAfter: 2 });
  }
  return pdf.save();
}
