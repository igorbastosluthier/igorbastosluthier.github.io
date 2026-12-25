/* O site mostra o prazo comum, sem fila (Igor, 25/12/2026), e nenhum aviso de falta de material ("enfraquece a venda").
   Prazo maior por causa da fila e falta de material se explicam no atendimento (HERMES), com outra opção.
   Rodar: node tests/prazo_bambu.test.js */
"use strict";
const fs = require("fs"), path = require("path");
const SITE = path.join(__dirname, ".."), le = (f) => fs.readFileSync(path.join(SITE, f), "utf8");
let falhas = 0;
const ok = (c, m) => { console.log((c ? "  ok  " : "  FALHOU  ") + m); if (!c) falhas++; };
const comum = { "index.html": /De 1 a 3 meses, conforme o modelo/, "irlandesa.html": /2 meses \(2 partes\) ou 3 meses \(4 partes\)/,
  "nativas.html": /bambu, cerca de 1 mês; madeira, 2 meses/, "pifanos.html": /Prazo: 2 meses/,
  "perguntas.html": /corpo único ou em 2 partes: 2 meses\. Madeira em 3 ou 4 partes: 3 meses/ };
for (const f in comum) ok(comum[f].test(le(f)), f + ": prazo comum");
const telas = fs.readdirSync(SITE).filter((f) => f.endsWith(".html")).concat(["assets/monte.js", "assets/busca.json"]);
for (const f of telas) {
  const m = le(f).match(/3 a 4 meses|meses no momento|por causa da fila|confirmo antes se tenho|em falta|falta[- ](de )?bambu|falta ate proxima|esgotad|sem estoque|indispon[ií]ve(l|is)/i);
  if (m) ok(false, f + ': frase que enfraquece a venda ("' + m[0] + '")');
}
ok(telas.length > 8, telas.length + " arquivos conferidos");
console.log(falhas ? falhas + " falha(s)" : "OK: prazo comum e sem aviso de falta");
process.exit(falhas ? 1 : 0);
