/* Bocal cônico do pífano: a direção e o tamanho da correção, contra uma referência independente.
   Referência: tests/fixtures/pife_cone_ref.json (gerada por tests/gen_pife_cone_ref.py: modelo de matrizes de transferência
   escrito à parte; tubo com o bocal em parábola x tubo reto, mesmo furo do sopro e mesmo lábio).
   Rodar: node tests/pife_cone.test.js
   - Marcar "Bocal cônico" ENCURTA o tubo. Antes alongava de 5 a 10 mm, e um pife de bocal cônico feito pela conta saía
     perto de 45 cents baixo no grave.
   - Da boca ao pé: a até 1,2 mm da referência. Cada furo: a até 1,5 mm.
   - Nos furos de cima o cone age ao contrário (afasta o furo do sopro): é isso que aproxima as oitavas.
   - Sem o cone marcado nada muda (tests/pife.test.js confere bit a bit).
   Caso que levou à conferência: relato de um construtor, pífano em Lá lendo meio tom abaixo, com o cone marcado num
   bambu que só afunilava 0,6 mm de ponta a ponta (entradas: tubo 16,8, parede 4, sopro 11,9, 26 °C). */
"use strict";
const assert = require("assert");
const P = require("../assets/pife-calc.js"), REF = require("./fixtures/pife_cone_ref.json");
let n = 0, piorPe = 0, piorFuro = 0;
const ok = (nome, fn) => { fn(); n++; console.log("  ok  " + nome); };
const TOL_PE = 1.2, TOL_FURO = 1.5;

function par(c) {
  const tom = P.TONS.find((t) => t.midi === c.midi).id;
  const base = { tom, la: 440, temp: c.temp, D: c.D, parede: c.parede, emb: c.emb, embForma: "redondo", lip: 0 };
  base.furos = P.otimizarFuros(base);
  return { reto: P.calcular(Object.assign({}, base, { cone: false })), cone: P.calcular(Object.assign({}, base, { cone: true })) };
}

assert.ok(REF.casos.length >= 6, "referência com pelo menos 6 casos");
REF.casos.forEach((c) => {
  ok(c.caso + ": o cone encurta o tubo e segue a referência", () => {
    const { reto, cone } = par(c);
    /* quanto o cone encurtou (positivo = mais curto), no pé e em cada furo, do pé para a boca */
    const dPe = reto.bocaAoPe - cone.bocaAoPe, dF = reto.furos.map((h, i) => h.daBoca - cone.furos[i].daBoca);
    assert.ok(cone.bocaAoPe < reto.bocaAoPe, "com o cone o tubo tem de ficar mais curto: reto " + reto.bocaAoPe.toFixed(1) + ", cone " + cone.bocaAoPe.toFixed(1));
    assert.ok(Math.abs(dPe - c.notas[0].delta_ref_mm) <= TOL_PE, "pé: encurtou " + dPe.toFixed(2) + " mm, referência " + c.notas[0].delta_ref_mm);
    dF.forEach((d, i) => assert.ok(Math.abs(d - c.notas[i + 1].delta_ref_mm) <= TOL_FURO,
      "furo " + (i + 1) + ": mudou " + d.toFixed(2) + " mm, referência " + c.notas[i + 1].delta_ref_mm));
    /* o furo de cima vai para o lado do pé (delta negativo), o contrário do que acontece no grave */
    assert.ok(dF[dF.length - 1] < 0 && c.notas[6].delta_ref_mm < 0, "furo de cima: o cone afasta do sopro");
    piorPe = Math.max(piorPe, Math.abs(dPe - c.notas[0].delta_ref_mm));
    dF.forEach((d, i) => { piorFuro = Math.max(piorFuro, Math.abs(d - c.notas[i + 1].delta_ref_mm)); });
  });
});

ok("o resultado traz as medidas do bocal que a tela mostra (1/4 do tubo, 0,9 D na rolha)", () => {
  const e = { tom: "sol", la: 440, temp: 25, D: 18, parede: 4, emb: 10, embForma: "redondo", lip: 0, furos: [8, 10, 7, 10, 10, 10], cone: true };
  const r = P.calcular(e);
  assert.ok(Math.abs(r.cone.inicio - (r.rolha + r.bocaAoPe) / 4) < 0.01, "o estreitamento ocupa 1/4 do tubo (rolha + boca ao pé)");
  assert.ok(Math.abs(r.cone.rolha - 16.2) < 1e-9 && r.cone.sopro > 16.2 && r.cone.sopro < 16.5, JSON.stringify(r.cone));
  assert.strictEqual(P.calcular(Object.assign({}, e, { cone: false })).cone, null);
});

console.log("pífano, bocal cônico: " + n + " verificações; pé a até " + piorPe.toFixed(1) + " mm da referência, furos a até " + piorFuro.toFixed(1) + " mm — OK");
