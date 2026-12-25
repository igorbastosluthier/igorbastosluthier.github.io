# Manutenção do site igorbastosluthier.com.br

Guia para retomar o trabalho no site, numa nova sessão do Claude, no Codex ou à mão.
Esta pasta começa com `_`, então o GitHub Pages (Jekyll) **não publica** este arquivo.

---

## 1. Onde fica e como publica
| Item | Valor |
|---|---|
| Repositório local | `C:\HERMES\negocios\flautas-igor\site` |
| Remoto | `https://github.com/igorbastosluthier/igorbastosluthier.github.io.git`, ramo **main** |
| Hospedagem | GitHub Pages, domínio próprio pelo arquivo `CNAME` (`igorbastosluthier.com.br`) |
| Build | nenhum: HTML/CSS/JS estático. Sem `.nojekyll` e sem `_config.yml`: o Jekyll padrão do Pages ignora pastas e arquivos começados com `_` |
| Identidade do git | `Igor Bastos Luthier <airbastos2@gmail.com>` (já configurada no repositório) |

**Checagens do HERMES:** SITE_DIR aponta para este repositório. Em um terminal aberto antes da migração, defina SITE_DIR para o caminho desta pasta antes de rodar resolvidos_check.py.

**Publicar = commit + push no main.** O Pages atualiza em 1–2 minutos.

```
cd C:\HERMES\negocios\flautas-igor\site
git pull --ff-only
# editar
node tests/pife.test.js && node tests/naf.test.js && node tests/afinador.test.js && node tests/afinador_vies.test.js && node tests/escalas.test.js && node tests/pife_motor.test.js && node tests/furos_varredura.test.js && node tests/videos_som.test.js
python tools/build_search_index.py && node tests/busca.test.js
node tests/tabela_hermes.test.js
git add <arquivos>
git commit -m "área: o que mudou (em português, para o Igor ler)"
git push origin main
```

**Antes de editar:** rode `git pull` e `git status`. Outras sessões (Claude/Codex/Hermes) também já publicaram aqui.

**Nunca:** `push --force`, apagar histórico, nem publicar texto com dados privados.

**Cache dos navegadores.** Os HTML carregam os scripts com versão (`assets/pife-afinador.js?v=9`). Ao mudar um `.js` ou `.css`, **aumente o `?v=`** em todas as páginas que o usam (procure pelo nome do arquivo). Senão, quem já visitou continua com a versão antiga.

**Final de linha.** Os HTML estão em CRLF. Edite sem converter o arquivo inteiro. Confira com `git show --stat HEAD`: deve mudar só o que você mexeu.

---

## 2. Estrutura
| Arquivo | O que é |
|---|---|
| `index.html` | página inicial (tem o cartão da calculadora: hoje "Calculadora de pife", **a renomear para "Faça sua flauta"**) |
| `calculadora.html` | calculadora (modos Pífano e Flauta NAF) + afinador embutido |
| `afinador.html` | afinador sozinho |
| `pifanos.html`, `nativas.html`, `irlandesa.html`, `monte.html`, `galeria.html`, `estojos.html`, `valores.html`, `tabelas.html`, `perguntas.html`, `sobre.html`, `privacidade.html`, `404.html` | páginas de conteúdo |
| `assets/pife-calc.js` | núcleo do cálculo do pífano (sem DOM; testado em node) |
| `assets/pife-ui.js` | tela da calculadora do pífano (desenho, molde 1:1, estado na URL) |
| `assets/naf-calc.js` / `assets/naf-ui.js` | núcleo e tela da NAF (núcleo Bracker, 5/6 furos) |
| `assets/ajuste-furos.js` | ajuste automático do tamanho dos furos sugeridos para nenhum ficar encostado (folga entre bordas ≥ 3 mm ou 15% do tubo; furo de 3,5 mm/25% até 80% do tubo, 72% na NAF); as posições saem da conta normal |
| `assets/escalas.js` | escalas do app (nomes, graus, quais servem para cada flauta e nº de furos) e o botão "Ouvir escala" (Web Audio) |
| `assets/pife-afinador.js` | afinador (YIN + refino; ver seção 4) |
| `assets/site.css`, `mix.css`, `naf.css`, `feedback.*`, `monte.js` | estilo, feedback e montagem |
| `busca.html`, `assets/busca.js`, `assets/busca.css`, `assets/busca.json` | busca do site (lupa no cabeçalho de todas as páginas, tecla `/`). O `busca.json` é **gerado**: rode `python tools/build_search_index.py` depois de mudar qualquer página (peça nova, texto novo) e publique junto. O script também põe o id de cada peça (`p-<foto>`), das perguntas (`q-...`) e dos títulos de Valores/Tabelas/Privacidade, a lupa no cabeçalho e o `?v=` da busca (tirado do conteúdo do arquivo). Página nova: inclua em `PAGINAS` no script. Sinônimos (naf = nativa, pife = pífano, roxinho = purpleheart, Sol = G…) ficam em `SINONIMOS` |
| `img/`, `vid/` | imagens e vídeos |
| Versões de teste | Usar prévia fora do ramo publicado. O ramo main é a publicação oficial. |
| `tests/` | testes em node (seção 3) |
| `sitemap.xml`, `robots.txt`, `CNAME` | SEO e domínio |

---

## 3. Testes (rodar sempre antes de publicar)
| Comando | Confere |
|---|---|
| `node tests/tabela_hermes.test.js` | site e HERMES com os mesmos preços, nos dois sentidos (Valores, Monte e preços soltos nas outras páginas); lista o que difere |
| `node tests/pife.test.js` | cálculo do pífano contra `tests/fixtures/pife.json` (gerado por `tests/gen_pife_fixtures.js`) |
| `node tests/pife_motor.test.js` | pífano contra o motor do app (`tests/fixtures/pife_motor.json`, gerado por `tests/gen_pife_motor.py`): pé a até 1,5 mm, furos a até 7 mm (rms ≤ 2,5 mm) |
| `node tests/naf.test.js` | cálculo da NAF contra `tests/fixtures/naf_ref.json` (gerado por `tests/gen_naf_reference.py`) |
| `node tests/afinador.test.js` | estabilidade do afinador numa página falsa: nome da nota firme, oitava certa, agulha firme, melodia, só ruído = sem nota |
| `node tests/afinador_vies.test.js` | **viés** do detector: Sol 3 a Mi 7, sons de flauta com pouco e muito sopro; exige viés ≤ 2 cents e p95 ≤ 4 cents |
| `node tests/videos_som.test.js` | vídeos das peças: o botão só diz "com som" quando o vídeo é o Igor **tocando** aquela flauta (lista conferida em `tests/fixtures/videos_tocando.json` + o arquivo tem áudio); os outros usam `class="play so-ver"` ("Ver o vídeo"). Vídeo novo de peça: só entra como "com som" depois de ouvir/medir e pôr na lista |
| `node tests/escalas.test.js` | escalas iguais às do app (`tests/fixtures/escalas_app.json`, gerado por `tests/gen_escalas_app.py`), notas tocadas no "Ouvir escala", pífano e NAF com outra escala/nº de furos |
| `node tests/furos_varredura.test.js` | todas as escalas × furos × tons do pífano e da NAF (e Personalizada): 0 furos encostados, 0 erros, notas certas |
| `python tools/build_search_index.py --check` | o índice da busca e os ids das peças estão em dia com as páginas (sai com erro se esqueceram de rodar o script) |
| `node tests/busca.test.js` | busca: todo link do índice cai num id que existe, toda miniatura existe, e as buscas do Igor (pifano, jacaranda, aguia, lobo, irlandesa, afinador, calculadora, estojo, roxinho sol…) trazem o certo |
| `python tools/pecas_distintas.py` | Irlandesa (página e galeria): uma flauta por card. Cada card aponta para uma peça em `tests/fixtures/pecas_irlandesa.json`; falha se dois cards mostram a mesma flauta (ou um card antigo repetido volta), se a legenda não cita a madeira, se uma foto se repete (hash perceptual) ou se há menos de 3 madeiras. Card novo de irlandesa: incluir na lista |
| `tests/browser/*.test.js` | testes no navegador (Chrome via CDP, `tests/browser/cdp.js`) da tela da NAF e da busca (`busca.test.js`: lupa em todas as páginas e larguras, `/`, Enter, Esc, celular; `BUSCA_FOTOS=<pasta>` grava as fotos da tela) |

---

## 4. Afinador (`assets/pife-afinador.js`)
1. **YIN:** diferença quadrática + média cumulativa normalizada. Fica o **primeiro** vale que chega perto do vale mais fundo; por isso não pula oitava com sopro.
2. Desde 09/11/2026, depois disso fica **o vale mais fundo a ±6 % desse primeiro vale**. O ruído do sopro criava vales falsos antes do verdadeiro, e o afinador lia alto: +31 cents no Sol 3 soproso.
3. **Refino pela soma dos harmônicos** (Goertzel com janela de Hann): ±40 cents em passos de 4, depois ±4 em passos de 0,5, com interpolação parabólica. Antes, nos agudos, lia +3 cents.
4. **Custo:** ~2 ms por quadro no PC (o YIN sozinho, ~0,5 ms).
5. **Medido:** pior viés 1 cent, 0 saltos de oitava.

O mesmo algoritmo existe no app Oficina CNC (`codigo/flute_tuner.py`). Mantenha os dois iguais.

---

## 5. Calculadoras
- **Pífano:** `pife-calc.js`. **NAF:** `naf-calc.js` (núcleo Bracker).
- O motor de referência do Igor está no app desktop `C:\CNC\Igor\PROGRAMAS\Aplainar Superfície\codigo\motor\` (Motor Único, matrizes de transferência, validado em NAFs medidas). Diferenças entre o site e o motor estão sendo levantadas em 09/11/2026 (ver seção 7).
- **Regras de texto da tela (pedidos do Igor):**
  - português simples;
  - **sem jargão** (nada de "Bracker", "cutoff", "modelo", nomes de software);
  - só avisos que a pessoa consegue resolver;
  - resumo enxuto.

---

## 6. Regras gerais do Igor para o site
- Privacidade: texto enxuto, sem nome do software nem detalhes técnicos; CNPJ e endereço no rodapé.
- Toda mudança vem com teste quando há cálculo ou áudio.
- Commit em português, dizendo o efeito para quem usa ("afinador: nota firme com sopro…").

---

## 7. Pendências (09/11/2026)
- Feito em 09/11/2026: "Faça sua flauta" (página inicial, menu, rodapé), "Bocal" no lugar de "cabeça", altura da janela da NAF = parede, escalas do app com nº de furos (pífano 5/6/7, NAF 5/6) e "Ouvir escala" (Subir / Ida e volta).
- Pífano: correção do sopro e dos furos alinhada ao motor do app (09/11/2026; erro ~10 cents, antes até 136). Falta: furos ainda até ~6 mm do motor no Sol (furo de meio tom).
- Alinhar o resto do cálculo do site ao motor do app: frequência de corte com √2 (Benade), chaminé = parede, cabeça cônica Boehm (cone reto desde a embocadura), temperatura/A4. A comparação numérica está em andamento.
