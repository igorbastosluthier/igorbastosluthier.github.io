/* Site e HERMES de acordo (Igor, 25/12/2026: "Hermes e site tem que estar de acordo sempre").
   Compara valores.html, monte.html e os preços soltos das outras páginas com a tabela do HERMES, nos dois sentidos, e
   falha com a lista do que difere. Só lê. O script é do HERMES: usa o da versão instalada (ou o do repositório).
   Rodar: node tests/tabela_hermes.test.js
   Uma diferença que é decisão do Igor entra em DECIDED, no script, com a data e a mensagem dele. */
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const SITE = path.join(__dirname, "..");
const RAIZ = process.env.HERMES_ROOT || "C:/HERMES";
const script = [process.env.SITE_TABLE_CHECK, RAIZ + "/runtime/releases/current/scripts/h4/site_table_check.py",
  RAIZ + "/motor/scripts/h4/site_table_check.py"].find((p) => p && fs.existsSync(p));
if (!script) { console.error("FALHOU: não achei o site_table_check.py do HERMES"); process.exit(1); }
const estado = process.env.HERMES_STATE || RAIZ + "/runtime/home/state";
const r = spawnSync("python", [script, "--site", SITE, "--state", estado], { encoding: "utf8" });
process.stdout.write(r.stdout || "");
if (r.status !== 0) {
  console.error("FALHOU: site e HERMES não estão de acordo (ou não deu para comparar). " + (r.stderr || "").slice(-300));
  process.exit(1);
}
console.log("ok");
