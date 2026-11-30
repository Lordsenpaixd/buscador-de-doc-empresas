import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { toWinAnsi } from "../src/lib/pdf/builder";
import { gerarCartaoCnpj } from "../src/lib/pdf/cartao-cnpj";
import { DECLARACOES_IDS, gerarDeclaracao, gerarDeclaracoesUnificadas } from "../src/lib/pdf/declaracoes";
import { gerarOficio } from "../src/lib/pdf/oficio";
import { empresaFixture } from "./fixtures/empresa";

const dados = {
  empresa: empresaFixture,
  representante: { nome: "MARIA DA SILVA", cpf: "12345678909", cargo: "Sócio-Administrador" },
  orgao: "Prefeitura Municipal de São Paulo",
  referencia: "Pregão Eletrônico nº 90012/2026",
  local: "São Paulo/SP",
  opcoes: { empregaAprendiz: true, menosDe100Empregados: true },
};

const isPdf = (b: Uint8Array) => Buffer.from(b.slice(0, 5)).toString() === "%PDF-";

test("toWinAnsi preserva acentos e troca caracteres não suportados", () => {
  assert.equal(toWinAnsi("Declaração nº 1 § 2º — ação"), "Declaração nº 1 § 2º — ação");
  assert.equal(toWinAnsi("índice ≥ 1 ✓"), "índice >= 1 [x]");
});

test("gera as 4 declarações e o PDF unificado", async () => {
  for (const id of DECLARACOES_IDS) assert.ok(isPdf(await gerarDeclaracao(id, dados)), id);
  const all = await gerarDeclaracoesUnificadas(dados);
  const doc = await PDFDocument.load(all);
  assert.equal(doc.getPageCount(), 4);
});

test("gera espelho do cartão CNPJ e ofícios", async () => {
  assert.ok(isPdf(await gerarCartaoCnpj(empresaFixture, new Date().toISOString())));
  for (const tipo of ["PRORROGACAO_ARP", "ADITIVO", "ACEITE_ARP"] as const) {
    const bytes = await gerarOficio({
      tipo, empresa: empresaFixture, representante: dados.representante, numeroOficio: "7", orgao: dados.orgao,
      numeroInstrumento: "12/2025", processo: dados.referencia, objeto: "fornecimento de materiais", vigenciaAtualFim: "2026-12-31",
      mesesProrrogacao: 12, ressalvarReajuste: true, local: dados.local,
    });
    assert.ok(isPdf(bytes), tipo);
  }
});
