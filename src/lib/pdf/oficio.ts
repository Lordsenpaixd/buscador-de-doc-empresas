import { formatCnpj } from "@/lib/cnpj";
import type { Empresa } from "@/lib/types";
import { dataPorExtenso, formatDateBR } from "@/lib/utils";
import { PdfBuilder } from "./builder";
import { enderecoCompleto, formatCpf, type Representante } from "./common";

export type TipoOficio = "PRORROGACAO_ARP" | "ADITIVO" | "ACEITE_ARP";

export interface DadosOficio {
  tipo: TipoOficio;
  empresa: Empresa;
  representante: Representante;
  numeroOficio: string;
  orgao: string;
  destinatario?: string; // ex.: "Gestor(a) do Contrato / Setor de Compras"
  numeroInstrumento: string; // nº da Ata ou do Contrato
  processo: string; // ex.: "Pregão Eletrônico nº 90012/2025"
  objeto: string;
  vigenciaAtualFim?: string; // ISO
  mesesProrrogacao?: number;
  ressalvarReajuste?: boolean;
  local: string;
  data?: Date;
}

const ASSUNTO: Record<TipoOficio, (d: DadosOficio) => string> = {
  PRORROGACAO_ARP: (d) => `Manifestação de interesse na prorrogação da Ata de Registro de Preços nº ${d.numeroInstrumento}`,
  ADITIVO: (d) => `Manifestação de interesse na prorrogação do Contrato nº ${d.numeroInstrumento} (Termo Aditivo)`,
  ACEITE_ARP: (d) => `Aceite da Ata de Registro de Preços nº ${d.numeroInstrumento}`,
};

function corpo(d: DadosOficio): string[] {
  const e = d.empresa;
  const ident = `${e.razaoSocial.toUpperCase()}, inscrita no CNPJ sob o nº ${formatCnpj(e.cnpj)}, com sede na ${enderecoCompleto(e)}`;
  const vig = d.vigenciaAtualFim ? `, com vigência até ${formatDateBR(d.vigenciaAtualFim)}` : "";
  const meses = d.mesesProrrogacao ?? 12;
  const mesesTxt = `${meses} (${meses === 12 ? "doze" : meses === 6 ? "seis" : meses === 24 ? "vinte e quatro" : String(meses)}) meses`;

  const paragrafos: string[] = [];
  if (d.tipo === "PRORROGACAO_ARP") {
    paragrafos.push(
      `A empresa ${ident}, detentora da Ata de Registro de Preços nº ${d.numeroInstrumento}, decorrente do ${d.processo}, cujo objeto é ${d.objeto}${vig}, vem, respeitosamente, por meio de seu representante legal, manifestar formalmente seu INTERESSE NA PRORROGAÇÃO da referida Ata por igual período de ${mesesTxt}, nos termos do art. 84 da Lei nº 14.133/2021, mantidos os preços registrados e as demais condições originalmente pactuadas.`,
    );
  } else if (d.tipo === "ADITIVO") {
    paragrafos.push(
      `A empresa ${ident}, contratada por meio do Contrato nº ${d.numeroInstrumento}, decorrente do ${d.processo}, cujo objeto é ${d.objeto}${vig}, vem, respeitosamente, por meio de seu representante legal, manifestar formalmente seu INTERESSE NA PRORROGAÇÃO do prazo de vigência contratual por mais ${mesesTxt}, mediante celebração de Termo Aditivo, nos termos do art. 107 da Lei nº 14.133/2021.`,
    );
    if (d.ressalvarReajuste) {
      paragrafos.push(
        "Ressalva, desde já, o direito ao reajuste/repactuação dos preços contratados, na forma prevista no contrato e na Lei nº 14.133/2021 (arts. 25, §7º, 92, V, e 135), requerendo que a concessão seja apreciada em conjunto com a presente prorrogação, a fim de evitar a preclusão lógica do direito.",
      );
    }
  } else {
    paragrafos.push(
      `A empresa ${ident}, convocada no âmbito do ${d.processo}, cujo objeto é ${d.objeto}, vem, respeitosamente, por meio de seu representante legal, manifestar seu ACEITE e sua concordância integral com os termos da Ata de Registro de Preços nº ${d.numeroInstrumento}, comprometendo-se a fornecer os itens registrados nos preços, quantidades e condições nela estabelecidos, nos termos dos arts. 82 a 87 da Lei nº 14.133/2021.`,
    );
  }

  paragrafos.push(
    "Declara, para os devidos fins, que mantém todas as condições de habilitação e qualificação exigidas no procedimento licitatório (art. 92, XVI, da Lei nº 14.133/2021), conforme certidões anexas, e que inexistem fatos impeditivos à continuidade da relação com a Administração.",
    "Colocamo-nos à disposição para quaisquer esclarecimentos que se fizerem necessários.",
  );
  return paragrafos;
}

export async function gerarOficio(d: DadosOficio): Promise<Uint8Array> {
  const e = d.empresa;
  const pdf = await PdfBuilder.create({
    title: ASSUNTO[d.tipo](d),
    author: e.razaoSocial,
    footer: `${e.razaoSocial} — CNPJ ${formatCnpj(e.cnpj)} — ${[e.telefone, e.email].filter(Boolean).join(" — ")}`,
  });

  // Cabeçalho (papel timbrado simplificado)
  pdf.text(e.razaoSocial.toUpperCase(), { bold: true, size: 12, align: "center", spacingAfter: 0 });
  pdf.text(`CNPJ ${formatCnpj(e.cnpj)} — ${enderecoCompleto(e)}`, { size: 8.5, align: "center", spacingAfter: 6 });
  pdf.rule();

  pdf.text(`OFÍCIO Nº ${d.numeroOficio || "___"}/${(d.data ?? new Date()).getFullYear()}`, { bold: true, size: 11 });
  pdf.text(`${d.local}, ${dataPorExtenso(d.data)}.`, { align: "right", size: 11, spacingAfter: 16 });

  pdf.text(`Ao(À) ${d.orgao}`, { bold: true, size: 11, spacingAfter: 0 });
  if (d.destinatario) pdf.text(`A/C: ${d.destinatario}`, { size: 11, spacingAfter: 0 });
  pdf.space(10);
  pdf.text(`Assunto: ${ASSUNTO[d.tipo](d)}`, { bold: true, size: 11, spacingAfter: 16 });

  pdf.text("Prezados(as) Senhores(as),", { size: 11, spacingAfter: 10 });
  for (const p of corpo(d)) pdf.text(p, { align: "justify", size: 11, lineHeight: 17, spacingAfter: 10 });

  pdf.text("Anexos:", { bold: true, size: 10, spacingAfter: 2 });
  pdf.text(
    "• CND relativa aos Tributos Federais e à Dívida Ativa da União; • CND Estadual; • CND Municipal; • CRF/FGTS; • CNDT; • Certidão consolidada TCU/CNJ/CEIS/CNEP.",
    { size: 9.5, spacingAfter: 8 },
  );

  pdf.text("Atenciosamente,", { size: 11 });
  pdf.signature(d.representante.nome || "Representante Legal", [
    d.representante.cargo,
    d.representante.cpf ? `CPF ${formatCpf(d.representante.cpf)}` : "",
    e.razaoSocial,
  ]);
  return pdf.save();
}
