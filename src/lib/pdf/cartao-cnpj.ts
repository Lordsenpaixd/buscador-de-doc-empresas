import { formatCnpj } from "@/lib/cnpj";
import type { Empresa } from "@/lib/types";
import { formatDateBR, formatBRL } from "@/lib/utils";
import { COLORS, PdfBuilder } from "./builder";
import { formatCep } from "./common";

/**
 * Espelho do Comprovante de Inscrição e Situação Cadastral.
 * IMPORTANTE: não substitui o comprovante oficial emitido no site da RFB —
 * o documento traz essa ressalva e o link de emissão oficial.
 */
export async function gerarCartaoCnpj(e: Empresa, consultadoEm: string): Promise<Uint8Array> {
  const pdf = await PdfBuilder.create({ title: `Dados cadastrais — ${e.razaoSocial}`, footer: `Fonte: ${e.fonte} (dados públicos da RFB)` });

  pdf.text("REPÚBLICA FEDERATIVA DO BRASIL — CADASTRO NACIONAL DA PESSOA JURÍDICA", { align: "center", bold: true, size: 10, color: COLORS.muted, spacingAfter: 2 });
  pdf.text("ESPELHO DE DADOS CADASTRAIS", { align: "center", bold: true, size: 15, color: COLORS.primary, spacingAfter: 2 });
  pdf.text("Documento informativo — não substitui o Comprovante de Inscrição e de Situação Cadastral emitido pela RFB.", {
    align: "center", size: 8.5, color: COLORS.red, spacingAfter: 10,
  });
  pdf.rule();

  pdf.keyValues([
    ["NÚMERO DE INSCRIÇÃO", `${formatCnpj(e.cnpj)} — ${e.matriz ? "MATRIZ" : "FILIAL"}`],
    ["DATA DE ABERTURA", formatDateBR(e.dataAbertura)],
    ["NOME EMPRESARIAL", e.razaoSocial],
    ["NOME FANTASIA", e.nomeFantasia ?? "********"],
    ["PORTE", e.porte ?? "—"],
    ["ATIVIDADE PRINCIPAL", `${e.cnaePrincipal.codigo} — ${e.cnaePrincipal.descricao}`],
    ["ATIVIDADES SECUNDÁRIAS", e.cnaesSecundarios.length ? e.cnaesSecundarios.map((c) => `${c.codigo} — ${c.descricao}`).join("\n") : "Não informada"],
    ["NATUREZA JURÍDICA", e.naturezaJuridica],
    ["LOGRADOURO", `${e.endereco.logradouro}, ${e.endereco.numero}${e.endereco.complemento ? ` — ${e.endereco.complemento}` : ""}`],
    ["BAIRRO / MUNICÍPIO / UF", `${e.endereco.bairro} — ${e.endereco.municipio}/${e.endereco.uf}`],
    ["CEP", formatCep(e.endereco.cep)],
    ["TELEFONE / E-MAIL", [e.telefone, e.email].filter(Boolean).join(" — ") || "—"],
    ["SITUAÇÃO CADASTRAL", `${e.situacaoCadastral} (desde ${formatDateBR(e.dataSituacaoCadastral)})`],
    ["MOTIVO DA SITUAÇÃO", e.motivoSituacao ?? "—"],
    ["CAPITAL SOCIAL", formatBRL(e.capitalSocial)],
    ["SIMPLES / MEI", `${e.optanteSimples ? "Optante pelo Simples" : "Não optante pelo Simples"}${e.optanteMei ? " — MEI" : ""}`],
    ["INSCRIÇÕES ESTADUAIS", e.inscricoesEstaduais.length ? e.inscricoesEstaduais.map((i) => `${i.numero} (${i.uf}) ${i.ativa ? "ATIVA" : "INATIVA"}`).join("\n") : "Não localizada via API"],
  ]);

  if (e.qsa.length) {
    pdf.rule();
    pdf.heading("QUADRO DE SÓCIOS E ADMINISTRADORES (QSA)", 11);
    pdf.keyValues(e.qsa.map((s) => [s.qualificacao.toUpperCase().slice(0, 28), `${s.nome}${s.dataEntrada ? ` (desde ${formatDateBR(s.dataEntrada)})` : ""}`]), 170);
  }

  pdf.rule();
  pdf.text(`Consulta realizada em ${new Date(consultadoEm).toLocaleString("pt-BR")} via ${e.fonte}.`, { size: 8.5, color: COLORS.muted, spacingAfter: 0 });
  pdf.text(
    `Comprovante oficial: https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/Cnpjreva_Solicitacao.asp?cnpj=${e.cnpj}`,
    { size: 8.5, color: COLORS.muted },
  );
  return pdf.save();
}
