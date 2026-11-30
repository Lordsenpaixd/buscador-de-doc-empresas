import { test } from "node:test";
import assert from "node:assert/strict";
import { interpretarInfoSimples } from "../src/lib/services/certidoes/infosimples";
import { parseCertidaoConsolidada } from "../src/lib/services/sancoes/tcu";
import { sancaoVigente } from "../src/lib/services/sancoes/transparencia";

test("parser da certidão consolidada do TCU", () => {
  const itens = parseCertidaoConsolidada({
    certidoes: [
      { emissor: "TCU", tipo: "Licitantes Inidôneos", situacao: "NADA_CONSTA" },
      { emissor: "CNJ", tipo: "CNIA - Improbidade Administrativa", situacao: "NADA_CONSTA" },
      { emissor: "Portal da Transparência", tipo: "CEIS", situacao: "CONSTA", observacao: "Suspensão" },
      { emissor: "Portal da Transparência", tipo: "CNEP", situacao: "Nada Consta" },
      { emissor: "Outro", tipo: "Desconhecido", situacao: "NADA_CONSTA" },
    ],
  });
  const by = Object.fromEntries(itens.map((i) => [i.fonte, i]));
  assert.equal(itens.length, 4);
  assert.equal(by.TCU.nadaConsta, true);
  assert.equal(by.CNJ.nadaConsta, true);
  assert.equal(by.CEIS.nadaConsta, false);
  assert.equal(by.CNEP.nadaConsta, true);
});

test("interpretação de retornos InfoSimples", () => {
  assert.equal(interpretarInfoSimples({ tipo: "Certidão Negativa", validade: "28/05/2027" }).status, "REGULAR");
  assert.equal(interpretarInfoSimples({ tipo: "Certidão Negativa", validade: "28/05/2027" }).validade, "2027-05-28");
  assert.equal(interpretarInfoSimples({ tipo: "Certidão Positiva com Efeitos de Negativa" }).resumo.includes("CPEN"), true);
  assert.equal(interpretarInfoSimples({ tipo: "Certidão Positiva" }).status, "IRREGULAR");
  assert.equal(interpretarInfoSimples({ conseguiu_emitir_certidao_negativa: false }).status, "IRREGULAR");
  assert.equal(interpretarInfoSimples({ situacao: "REGULAR", certidao_positiva: "não" }).status, "REGULAR");
});

test("sanção vigente x encerrada", () => {
  assert.equal(sancaoVigente({ dataFim: null }, "2026-11-30"), true);
  assert.equal(sancaoVigente({ dataFim: "2027-01-01" }, "2026-11-30"), true);
  assert.equal(sancaoVigente({ dataFim: "2025-01-01" }, "2026-11-30"), false);
});
