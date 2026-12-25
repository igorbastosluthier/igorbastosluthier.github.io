/* Prazo e falta de bambu iguais em todas as páginas (Igor, 22/12/2026: madeira "3 a 4 meses no momento"; bambu só para
   flautas pequenas, em falta de Sol para baixo). Quando ele mudar, mude aqui e nas páginas.
   Rodar: node tests/prazo_bambu.test.js */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SITE = path.join(__dirname, ".."), le = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
let falhas = 0;
const ok = (c, m) => { console.log((c ? "  ok  " : "  FALHOU  ") + m); if (!c) falhas++; };
for (const f of ["index.html", "irlandesa.html", "nativas.html", "pifanos.html", "perguntas.html"]) {
  const t = le(f);
  ok(/3 a 4 meses no momento/.test(t), f + ": madeira de 3 a 4 meses");
  ok(!/1 a 3 meses|\b2 meses\b|[^\da] 3 meses/.test(t), f + ": sem o prazo antigo");
}
ok((le("valores.html").match(/class="note falta-bambu"/g) || []).length === 2, "valores: aviso no pífano e na nativa de bambu");
ok(/bambu está em falta/.test(le("pifanos.html")), "pífanos: aviso de falta de bambu");
/* o montador de verdade, com uma página falsa: cada modelo que tem bambu, em cada tom */
const MD = JSON.parse(le("monte.html").match(/id="MD">([\s\S]*?)<\/script>/)[1]);
const el = {}, novo = () => ({ value: "0", hidden: false, textContent: "", innerHTML: "", querySelectorAll: () => [], querySelector: () => ({ textContent: "" }) });
const doc = { getElementById: (i) => el[i] || (el[i] = novo()) };
doc.getElementById("MD").textContent = JSON.stringify(MD);
const win = {};
vm.runInNewContext(le("assets/monte.js"), { document: doc, window: win, location: { search: "" }, URLSearchParams, JSON, String, parseInt, encodeURIComponent });
let testados = 0;
MD.m.forEach((m, i) => (m.w || []).forEach((w, j) => m.t.forEach((t, k) => {
  if (w[1][k] == null) return;
  el.mw.value = el.mt.value = "0"; el.mm.value = String(i); el.mm.onchange(); el.mw.value = String(j); el.mt.value = String(k); el.mt.onchange();
  const deve = w[0] === "Bambu" && MD.tons[t].midi <= 67, avisa = /Bambu em falta/.test(el.mobs.textContent);
  testados++;
  if (deve !== avisa) ok(false, `montador: ${m.n}, ${w[0]}, ${t}: aviso ${avisa}, devia ser ${deve}`);
})));
ok(testados > 100, `montador: ${testados} combinações conferidas`);
console.log(falhas ? falhas + " falha(s)" : "OK: prazo e bambu");
process.exit(falhas ? 1 : 0);
