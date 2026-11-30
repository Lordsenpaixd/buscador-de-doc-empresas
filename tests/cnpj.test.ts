import { test } from "node:test";
import assert from "node:assert/strict";
import { formatCnpj, isValidCnpj, maskCnpjInput, sanitizeCnpj } from "../src/lib/cnpj";

test("valida CNPJs numéricos", () => {
  assert.equal(isValidCnpj("11.222.333/0001-81"), true);
  assert.equal(isValidCnpj("00000000000191"), true); // Banco do Brasil
  assert.equal(isValidCnpj("11.222.333/0001-82"), false);
  assert.equal(isValidCnpj("11111111111111"), false);
  assert.equal(isValidCnpj("123"), false);
});

test("valida CNPJ alfanumérico (IN RFB 2.229/2024)", () => {
  // Exemplo oficial da RFB: 12.ABC.345/01DE-35
  assert.equal(isValidCnpj("12.ABC.345/01DE-35"), true);
  assert.equal(isValidCnpj("12ABC34501DE36"), false);
});

test("formata e mascara", () => {
  assert.equal(formatCnpj("11222333000181"), "11.222.333/0001-81");
  assert.equal(maskCnpjInput("112223"), "11.222.3");
  assert.equal(maskCnpjInput("11222333000181999"), "11.222.333/0001-81");
  assert.equal(sanitizeCnpj(" 11.222.333/0001-81 "), "11222333000181");
});
