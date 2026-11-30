import { test } from "node:test";
import assert from "node:assert/strict";
import { montarChecklist, resumoChecklist } from "../src/lib/domain/checklist";
import { DOCUMENTOS } from "../src/lib/domain/documentos";
import { avaliarValidade } from "../src/lib/domain/validade";
import { empresaFixture } from "./fixtures/empresa";

const HOJE = "2026-11-30";

test("avaliação de validade (verde/amarelo/vermelho)", () => {
  assert.equal(avaliarValidade("2027-06-01", HOJE).status, "REGULAR");
  assert.equal(avaliarValidade("2026-12-05", HOJE).status, "PENDENTE");
  assert.equal(avaliarValidade("2026-11-29", HOJE).status, "IRREGULAR");
  assert.equal(avaliarValidade(null, HOJE).status, "REGULAR");
});

test("mapeia BrasilAPI para o domínio", () => {
  assert.equal(empresaFixture.cnaePrincipal.codigo, "41.20-4-00");
  assert.equal(empresaFixture.cnaesSecundarios.length, 1);
  assert.equal(empresaFixture.endereco.logradouro, "AVENIDA PAULISTA");
  assert.equal(empresaFixture.qsa[0].administrador, true);
  assert.equal(empresaFixture.qsa[1].administrador, false);
  assert.equal(empresaFixture.email, "contato@exemplo.com.br");
});

test("catálogo cobre todos os grupos A–F com ids únicos", () => {
  const ids = DOCUMENTOS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const g of ["A", "B", "C", "D", "E", "F"]) assert.ok(DOCUMENTOS.some((d) => d.grupo === g), `grupo ${g}`);
});

test("checklist: links por UF, sanções, uploads e upload vencido", () => {
  const itens = montarChecklist({
    empresa: empresaFixture,
    consultas: {
      ceis: { documentoId: "ceis", status: "REGULAR", resumo: "Nada consta", fonte: "CGU", consultadoEm: HOJE },
      cnep: { documentoId: "cnep", status: "IRREGULAR", resumo: "1 sanção vigente", fonte: "CGU", consultadoEm: HOJE },
      cnd_federal: { documentoId: "cnd_federal", status: "INDISPONIVEL", resumo: "use o link", fonte: "Link", consultadoEm: HOJE, linkEmissao: "https://x" },
    },
    consultasCarregando: false,
    uploads: [
      { documentoId: "contrato_social", dataValidade: null, nomeArquivo: "contrato.pdf" },
      { documentoId: "cnd_federal", dataValidade: "2026-11-01", nomeArquivo: "cnd.pdf" },
    ],
    gerados: new Set(["decl_menor"]),
    indices: null,
    finalidade: "LICITACAO",
    hoje: HOJE,
  });
  const by = Object.fromEntries(itens.map((i) => [i.doc.id, i]));

  assert.equal(by.cartao_cnpj.status, "REGULAR");
  assert.equal(by.contrato_social.status, "REGULAR");
  assert.equal(by.cnd_federal.status, "IRREGULAR"); // upload vencido
  assert.equal(by.ceis.status, "REGULAR");
  assert.equal(by.cnep.status, "IRREGULAR");
  assert.equal(by.decl_menor.status, "REGULAR");
  assert.equal(by.decl_pcd.status, "PENDENTE");
  assert.equal(by.indices_contabeis.status, "PENDENTE");
  assert.match(by.cnd_estadual.link!, /fazenda\.sp\.gov\.br/);
  assert.match(by.certidao_falencia.link!, /tjsp/);
  assert.match(by.cnd_municipal.link!, /SAO%20PAULO/);
  assert.equal(by.oficio_prorrogacao, undefined); // não aplicável a LICITACAO
  const r = resumoChecklist(itens);
  assert.equal(r.total, itens.length);
});

test("checklist de prorrogação de ARP inclui ofício e CADIN, exclui balanço", () => {
  const itens = montarChecklist({
    empresa: empresaFixture, consultas: {}, consultasCarregando: false, uploads: [], gerados: new Set(), indices: null, finalidade: "PRORROGACAO_ARP",
  });
  const ids = itens.map((i) => i.doc.id);
  assert.ok(ids.includes("oficio_prorrogacao"));
  assert.ok(ids.includes("cadin"));
  assert.ok(!ids.includes("balanco_dre"));
  assert.ok(!ids.includes("garantia_contratual")); // só para ADITIVO
});
