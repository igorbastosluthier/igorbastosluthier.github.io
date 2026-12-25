/* Prazo igual em todas as páginas (Igor, 22/12/2026: madeira "3 a 4 meses no momento") e nenhum aviso de falta de material
   no site (Igor, 25/12/2026: "não quero isso lá não, porque enfraquece a venda"; a falta se explica no atendimento, com
   outra opção). Rodar: node tests/prazo_bambu.test.js */
"use strict";
const fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, ".."), le = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
let falhas = 0;
const ok = (c, m) => { console.log((c ? "  ok  " : "  FALHOU  ") + m); if (!c) falhas++; };
for (const f of ["index.html", "irlandesa.html", "nativas.html", "pifanos.html", "perguntas.html"]) {
  const t = le(f);
  ok(/3 a 4 meses no momento/.test(t), f + ": madeira de 3 a 4 meses");
  ok(!/1 a 3 meses|\b2 meses\b|[^\da] 3 meses/.test(t), f + ": sem o prazo antigo");
}
const telas = fs.readdirSync(SITE).filter((f) => f.endsWith(".html")).concat(["assets/monte.js", "assets/busca.json"]);
for (const f of telas) {
  const m = le(f).match(/confirmo antes se tenho|em falta|falta[- ](de )?bambu|falta ate proxima|esgotad|sem estoque|indispon[ií]ve(l|is)/i);
  if (m) ok(false, f + ': fala em falta de material ("' + m[0] + '")');
}
ok(telas.length > 8, telas.length + " arquivos sem aviso de falta");
console.log(falhas ? falhas + " falha(s)" : "OK: prazo e sem aviso de falta");
process.exit(falhas ? 1 : 0);
