import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import * as r from "../public/regras.js";

const bolo = { tam: "M", massa: "Red velvet", recheios: ["Ninho", "Geleia de morango"], deco: "Semi vintage", cor: "Azul", add: { Cerejas: 4 }, hora: "9h às 12h" };
test("R1/R2: preço do bolo, ou a combinar sem tabela", () => {
  assert.equal(r.precoBolo(bolo, { P: 100, M: 150, G: 200, premio: 15 }), 150 + 15 + 10 + 6);
  assert.equal(r.precoBolo(bolo, null), null);
});
test("bolo só com o que existe no cardápio", () => {
  assert.ok(r.boloLimpo(bolo));
  for (const ruim of [{ tam: "X" }, { recheios: [] }, { recheios: ["Ninho", "Coco", "Maracujá"] }, { deco: "toString" }, { add: { Cerejas: 31 } }, { add: { "Cinta de KitKat": 2 } }, { add: { Cerejas: -1 } }, { add: { Cerejas: "4" } }]) assert.equal(r.boloLimpo({ ...bolo, ...ruim }), null, JSON.stringify(ruim));
  assert.equal(r.boloLimpo({ ...bolo, papel: "master" }).papel, undefined);
});
test("R3: prazo, domingo, dia fechado e fuso de Aracaju", () => {
  const loja = { prazo: 5, fechados: ["2027-01-08"] }, de = "2027-01-01"; // sexta
  assert.equal(r.diaAberto("2027-01-05", loja, de), false);
  assert.equal(r.diaAberto("2027-01-06", loja, de), true);
  assert.equal(r.diaAberto("2027-01-08", loja, de), false);
  assert.equal(r.diaAberto("2027-01-10", loja, de), false);
  assert.equal(r.hoje(new Date("2027-01-02T01:00Z")), "2027-01-01");
  assert.equal(r.diaPronta({ fechados: [] }, new Date("2027-01-02T17:30Z")), "2027-01-04", "sábado depois das 13h vai para segunda");
  assert.equal(r.diaPronta({ fechados: [] }, new Date("2027-01-04T15:00Z")), "2027-01-04");
  assert.equal(r.dataOk("2027-02-30"), false);
});
test("nomes do cardápio são os mesmos no desenho do bolo", () => {
  const c = vm.runInNewContext(readFileSync(new URL("../public/cake.js", import.meta.url), "utf8") + ";JSON.stringify([Object.keys(MASSAS), Object.keys(RECHEIOS), Object.keys(CORES)])");
  assert.deepEqual(JSON.parse(c), [r.MASSAS, [...r.RECHEIOS, ...r.PREMIUM], r.CORES]);
});

test('campo do código fica por cima das casinhas, para o clique do mouse chegar nele', async () => {
  const css = (await import('node:fs')).readFileSync(new URL('../public/otp.css', import.meta.url), 'utf8');
  assert.match(css.match(/\.otp-input \{[^}]*\}/)[0], /z-index: 1/);
});
