import { formatCnpj } from "@/lib/cnpj";
import type { Empresa } from "@/lib/types";
import { dataPorExtenso } from "@/lib/utils";
import { mergePdfs, PdfBuilder } from "./builder";
import { formatCpf, qualificacao, type Representante } from "./common";

/**
 * Declarações obrigatórias — Lei nº 14.133/2021.
 * Os textos seguem os modelos usuais (AGU / Compras.gov.br); revise-os
 * frente ao edital, que pode exigir redação específica.
 */

export type DeclaracaoId = "decl_menor" | "decl_pcd" | "decl_custos" | "decl_fatos_impeditivos";

export interface DadosDeclaracao {
  empresa: Empresa;
  representante: Representante;
  orgao: string;
  referencia: string; // ex.: "Pregão Eletrônico nº 90012/2026 — Processo nº 123/2026"
  local: string; // cidade/UF
  data?: Date;
  opcoes?: {
    /** Declaração do menor: emprega aprendiz a partir de 14 anos. */
    empregaAprendiz?: boolean;
    /** Declaração PcD: empresa com menos de 100 empregados (não sujeita à cota do art. 93 da Lei 8.213/91). */
    menosDe100Empregados?: boolean;
  };
}

interface ModeloDeclaracao {
  titulo: string;
  fundamento: string;
  corpo: (d: DadosDeclaracao) => string[];
}

export const MODELOS: Record<DeclaracaoId, ModeloDeclaracao> = {
  decl_menor: {
    titulo: "DECLARAÇÃO DE CUMPRIMENTO DO INCISO XXXIII DO ART. 7º DA CONSTITUIÇÃO FEDERAL",
    fundamento: "Art. 68, VI, da Lei nº 14.133/2021",
    corpo: (d) => [
      `${qualificacao(d.empresa, d.representante)} DECLARA, para fins do disposto no inciso VI do art. 68 da Lei nº 14.133, de 1º de abril de 2021, que não emprega menor de 18 (dezoito) anos em trabalho noturno, perigoso ou insalubre e não emprega menor de 16 (dezesseis) anos, salvo a partir de 14 (quatorze) anos, na condição de aprendiz, nos termos do inciso XXXIII do art. 7º da Constituição Federal.`,
      d.opcoes?.empregaAprendiz
        ? "Ressalva: ( X ) emprega menor, a partir de 14 (quatorze) anos, na condição de aprendiz."
        : "Ressalva: (   ) emprega menor, a partir de 14 (quatorze) anos, na condição de aprendiz.",
    ],
  },
  decl_pcd: {
    titulo: "DECLARAÇÃO DE CUMPRIMENTO DA RESERVA DE CARGOS PARA PESSOA COM DEFICIÊNCIA E REABILITADO DA PREVIDÊNCIA SOCIAL",
    fundamento: "Art. 63, IV, da Lei nº 14.133/2021",
    corpo: (d) => [
      `${qualificacao(d.empresa, d.representante)} DECLARA, sob as penas da lei, para fins do disposto no inciso IV do art. 63 da Lei nº 14.133, de 1º de abril de 2021, que cumpre as exigências de reserva de cargos para pessoa com deficiência e para reabilitado da Previdência Social, previstas em lei e em outras normas específicas, notadamente no art. 93 da Lei nº 8.213, de 24 de julho de 1991.`,
      ...(d.opcoes?.menosDe100Empregados
        ? ["Esclarece, ainda, que possui menos de 100 (cem) empregados, não estando sujeita à obrigação de preenchimento de cargos prevista no art. 93 da Lei nº 8.213/1991, comprometendo-se a cumpri-la caso venha a se enquadrar durante a vigência contratual."]
        : []),
      "Declara, por fim, estar ciente de que o descumprimento da reserva de cargos durante a execução contratual poderá ensejar a extinção do contrato, nos termos do art. 137, IX, da Lei nº 14.133/2021.",
    ],
  },
  decl_custos: {
    titulo: "DECLARAÇÃO DE INTEGRALIDADE DOS CUSTOS DA PROPOSTA",
    fundamento: "Art. 63, §1º, da Lei nº 14.133/2021",
    corpo: (d) => [
      `${qualificacao(d.empresa, d.representante)} DECLARA, para os fins do §1º do art. 63 da Lei nº 14.133, de 1º de abril de 2021, que sua proposta econômica compreende a integralidade dos custos para atendimento dos direitos trabalhistas assegurados na Constituição Federal, nas leis trabalhistas, nas normas infralegais, nas convenções coletivas de trabalho e nos termos de ajustamento de conduta vigentes na data de entrega das propostas.`,
      "Declara, ainda, que nos preços ofertados estão incluídos todos os tributos, encargos sociais, trabalhistas, previdenciários, fiscais e comerciais, taxas, fretes, seguros e quaisquer outras despesas que incidam ou venham a incidir sobre o objeto licitado.",
    ],
  },
  decl_fatos_impeditivos: {
    titulo: "DECLARAÇÃO DE INEXISTÊNCIA DE FATOS IMPEDITIVOS",
    fundamento: "Arts. 14 e 63, I, da Lei nº 14.133/2021",
    corpo: (d) => [
      `${qualificacao(d.empresa, d.representante)} DECLARA, sob as penas da lei, que até a presente data inexistem fatos impeditivos para sua habilitação no presente processo, estando ciente da obrigatoriedade de declarar ocorrências posteriores.`,
      "Declara, ainda, que atende aos requisitos de habilitação previstos no edital, respondendo pela veracidade das informações prestadas, na forma da lei (art. 63, I), e que não se enquadra em nenhuma das vedações de participação previstas no art. 14 da Lei nº 14.133/2021, inclusive quanto a sanções de impedimento de licitar e contratar ou de declaração de inidoneidade vigentes.",
    ],
  },
};

export const DECLARACOES_IDS = Object.keys(MODELOS) as DeclaracaoId[];

export async function gerarDeclaracao(id: DeclaracaoId, d: DadosDeclaracao): Promise<Uint8Array> {
  const modelo = MODELOS[id];
  const pdf = await PdfBuilder.create({
    title: `${modelo.titulo} — ${d.empresa.razaoSocial}`,
    author: d.empresa.razaoSocial,
    footer: `${d.empresa.razaoSocial} — CNPJ ${formatCnpj(d.empresa.cnpj)}`,
  });

  pdf.text(`Ao(À) ${d.orgao || "________________________________"}`, { bold: true, size: 10.5, spacingAfter: 0 });
  pdf.text(`Ref.: ${d.referencia || "________________________________"}`, { size: 10.5, spacingAfter: 24 });

  pdf.text(modelo.titulo, { bold: true, align: "center", size: 12.5, spacingAfter: 2 });
  pdf.text(`(${modelo.fundamento})`, { align: "center", size: 9.5, spacingAfter: 22 });

  for (const p of modelo.corpo(d)) pdf.text(p, { align: "justify", size: 11, spacingAfter: 12, lineHeight: 17 });

  pdf.space(18);
  pdf.text(`${d.local || "__________"}, ${dataPorExtenso(d.data)}.`, { align: "right", size: 11 });

  pdf.signature(d.representante.nome || "Representante Legal", [
    d.representante.cargo,
    d.representante.cpf ? `CPF ${formatCpf(d.representante.cpf)}` : "",
    d.empresa.razaoSocial,
  ]);
  return pdf.save();
}

/** Gera as 4 declarações em um único PDF (uma por página). */
export async function gerarDeclaracoesUnificadas(d: DadosDeclaracao, ids: DeclaracaoId[] = DECLARACOES_IDS): Promise<Uint8Array> {
  const arquivos = await Promise.all(ids.map((id) => gerarDeclaracao(id, d)));
  return mergePdfs(arquivos, `Declarações — ${d.empresa.razaoSocial}`);
}
