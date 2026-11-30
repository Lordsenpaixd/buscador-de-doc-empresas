import { test } from "node:test";
import assert from "node:assert/strict";
import { ipDaRequisicao, rateLimit } from "../src/lib/rate-limit";

test("rate limit em memória bloqueia após o limite", async () => {
  const chave = `teste:${Math.random()}`;
  const r = [];
  for (let i = 0; i < 4; i++) r.push((await rateLimit(chave, 3)).ok);
  assert.deepEqual(r, [true, true, true, false]);
  assert.equal((await rateLimit(`outra:${Math.random()}`, 3)).ok, true);
});

test("extrai IP dos headers do proxy", () => {
  assert.equal(ipDaRequisicao(new Request("http://x", { headers: { "x-forwarded-for": "200.1.2.3, 10.0.0.1" } })), "200.1.2.3");
  assert.equal(ipDaRequisicao(new Request("http://x", { headers: { "x-real-ip": "200.9.9.9" } })), "200.9.9.9");
  assert.equal(ipDaRequisicao(new Request("http://x")), "anon");
});
