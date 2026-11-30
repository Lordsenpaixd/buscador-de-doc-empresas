import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularIndices } from "../src/lib/domain/indices";

const base = {
  ativoCirculante: 500_000,
  realizavelLongoPrazo: 100_000,
  ativoTotal: 1_000_000,
  passivoCirculante: 250_000,
  passivoNaoCirculante: 150_000,
  patrimonioLiquido: 600_000,
};

test("calcula LG, LC e SG", () => {
  const r = calcularIndices(base);
  const v = Object.fromEntries(r.indices.map((i) => [i.id, i.valor]));
  assert.equal(v.LG, 1.5); // 600k / 400k
  assert.equal(v.LC, 2); // 500k / 250k
  assert.equal(v.SG, 2.5); // 1M / 400k
  assert.equal(r.todosAtendem, true);
  assert.equal(r.habilitado, true);
  assert.deepEqual(r.alertas, []);
});

test("reprova índice < 1 e aceita alternativa de PL mínimo", () => {
  const ruim = { ...base, ativoCirculante: 100_000, realizavelLongoPrazo: 0 };
  const sem = calcularIndices(ruim);
  assert.equal(sem.habilitado, false);
  const com = calcularIndices(ruim, { valorEstimado: 2_000_000 }); // 10% = 200k <= 600k
  assert.equal(com.patrimonioLiquido.exigido, 200_000);
  assert.equal(com.habilitado, true);
});

test("passivo zero gera índice indeterminado tratado como atendido", () => {
  const r = calcularIndices({ ...base, passivoCirculante: 0, passivoNaoCirculante: 0, patrimonioLiquido: 1_000_000 });
  assert.equal(r.indices[0].valor, null);
  assert.equal(r.indices[0].atende, true);
  assert.ok(r.alertas.length > 0);
});

test("alerta de balanço que não fecha", () => {
  const r = calcularIndices({ ...base, patrimonioLiquido: 10 });
  assert.ok(r.alertas.some((a) => a.includes("difere")));
});
