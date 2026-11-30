"use client";

import JSZip from "jszip";
import { formatCnpj } from "@/lib/cnpj";
import type { ItemChecklist } from "@/lib/domain/checklist";
import { DOCUMENTOS_POR_ID, GRUPOS } from "@/lib/domain/documentos";
import type { ResultadoIndices } from "@/lib/domain/indices";
import { gerarCartaoCnpj } from "@/lib/pdf/cartao-cnpj";
import { slug } from "@/lib/pdf/common";
import { gerarDeclaracao, MODELOS, type DadosDeclaracao, type DeclaracaoId } from "@/lib/pdf/declaracoes";
import { gerarRelatorioHabilitacao } from "@/lib/pdf/relatorio";
import type { DocumentoUpload } from "@/lib/storage/uploads";
import type { Empresa } from "@/lib/types";
import { todayISO } from "@/lib/utils";

/**
 * Monta o Dossiê de Habilitação (.ZIP) no navegador, organizado por pastas
 * conforme os grupos de habilitação da Lei nº 14.133/2021:
 *
 *   00_Relatorio_Habilitacao.pdf
 *   00_LEIA-ME.txt                         (pendências + links de emissão)
 *   01_Habilitacao_Juridica/               (Art. 66)
 *   02_Habilitacao_Fiscal_Social_Trabalhista/ (Art. 68)
 *   03_Qualificacao_Economico_Financeira/  (Art. 69)
 *   04_Qualificacao_Tecnica_e_Declaracoes/ (Arts. 63 e 67)
 *   05_Consultas_Idoneidade_Sancoes/       (Art. 91, §4º)
 *   06_Renovacao_Prorrogacao/              (Arts. 84 e 107)
 */

export interface EntradaDossie {
  empresa: Empresa;
  consultadoEm: string;
  checklist: ItemChecklist[];
  uploads: DocumentoUpload[];
  indices: ResultadoIndices | null;
  /** Se informado, as declarações são (re)geradas e incluídas. */
  declaracoes?: DadosDeclaracao | null;
  extras?: { pasta: string; nome: string; bytes: Uint8Array }[];
}

function extensao(nome: string, mime: string) {
  const m = /\.([a-z0-9]{2,5})$/i.exec(nome);
  if (m) return m[1].toLowerCase();
  return mime === "application/pdf" ? "pdf" : "bin";
}

export async function gerarDossieZip(e: EntradaDossie): Promise<Blob> {
  const zip = new JSZip();
  const pasta = (docId: string) => DOCUMENTOS_POR_ID[docId]?.pasta ?? "99_Outros";

  // Relatório geral + relatório de sanções
  const linhas = e.checklist.map((i) => ({ documentoId: i.doc.id, status: i.status, detalhe: i.detalhe }));
  zip.file("00_Relatorio_Habilitacao.pdf", await gerarRelatorioHabilitacao(e.empresa, linhas, e.indices));
  const linhasE = linhas.filter((l) => DOCUMENTOS_POR_ID[l.documentoId]?.grupo === "E");
  if (linhasE.length) {
    zip.file(`${GRUPOS[4].pasta}/Resultado_Consultas_CEIS_CNEP_TCU_CNJ.pdf`, await gerarRelatorioHabilitacao(e.empresa, linhasE, null, "CONSULTAS DE IDONEIDADE E SANÇÕES"));
  }

  // A. Espelho do cartão CNPJ
  zip.file(`${pasta("cartao_cnpj")}/Cartao_CNPJ_espelho_${e.empresa.cnpj}.pdf`, await gerarCartaoCnpj(e.empresa, e.consultadoEm));

  // Uploads do usuário, nomeados por tipo
  const contador: Record<string, number> = {};
  for (const u of e.uploads) {
    const doc = DOCUMENTOS_POR_ID[u.documentoId];
    if (!doc) continue;
    contador[u.documentoId] = (contador[u.documentoId] ?? 0) + 1;
    const n = contador[u.documentoId];
    const cat = u.categoria ? `_${slug(u.categoria)}` : "";
    const nome = `${slug(doc.nome).slice(0, 40)}${cat}${n > 1 ? `_${n}` : ""}.${extensao(u.nomeArquivo, u.mime)}`;
    zip.file(`${doc.pasta}/${nome}`, u.blob);
  }

  // Comprovantes retornados por APIs comerciais em base64 (data URL)
  for (const item of e.checklist) {
    const url = item.consulta?.comprovanteUrl;
    if (url?.startsWith("data:application/pdf;base64,")) {
      zip.file(`${item.doc.pasta}/${slug(item.doc.nome).slice(0, 40)}_API.pdf`, url.split(",")[1], { base64: true });
    }
  }

  // D. Declarações
  if (e.declaracoes) {
    for (const id of Object.keys(MODELOS) as DeclaracaoId[]) {
      if (!e.checklist.some((i) => i.doc.id === id)) continue;
      zip.file(`${pasta(id)}/Declaracoes/${slug(MODELOS[id].titulo).slice(0, 50)}.pdf`, await gerarDeclaracao(id, e.declaracoes));
    }
  }

  for (const x of e.extras ?? []) zip.file(`${x.pasta}/${x.nome}`, x.bytes);

  // LEIA-ME com pendências e links
  const pend = e.checklist.filter((i) => i.status !== "REGULAR");
  const leiame = [
    `DOSSIÊ DE HABILITAÇÃO — ${e.empresa.razaoSocial}`,
    `CNPJ ${formatCnpj(e.empresa.cnpj)} — gerado em ${new Date().toLocaleString("pt-BR")} pelo DocLicita`,
    "",
    "Estrutura conforme a Lei nº 14.133/2021:",
    ...GRUPOS.map((g) => `  ${g.pasta}  →  ${g.titulo} (${g.fundamento})`),
    "",
    pend.length ? `PENDÊNCIAS (${pend.length}):` : "Nenhuma pendência — todos os itens estão regulares.",
    ...pend.map((i) => `  [${i.status}] ${i.doc.nome}\n      ${i.detalhe}${i.link ? `\n      Emitir em: ${i.link}` : ""}`),
    "",
    "AVISO: o espelho do Cartão CNPJ é informativo. Confira sempre as certidões nos portais oficiais",
    "e as exigências específicas do edital (prazos de validade e redação das declarações).",
  ].join("\r\n");
  zip.file("00_LEIA-ME.txt", leiame);

  return zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

export function nomeDossie(empresa: Empresa) {
  return `Dossie_Habilitacao_${slug(empresa.razaoSocial).slice(0, 40)}_${empresa.cnpj}_${todayISO()}.zip`;
}
