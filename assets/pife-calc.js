/* Calculadora de Pife - Igor Bastos Luthier.
   Motor de cálculo próprio, escrito do zero a partir das fórmulas publicadas do método de comprimento efetivo
   (Flutomat, de Pete Kosel, que segue o trabalho de Hans Bracker e de C. J. Nederveen). Todas as medidas em mm. */
(function (root) {
  "use strict";
  /* ajuste automático do tamanho dos furos (ajuste-furos.js): no navegador vem antes deste arquivo */
  var Aj = typeof module === "object" && module.exports ? require("./ajuste-furos.js") : root.AjusteFuros;
  /* tamanho sugerido dos furos por regras (furos-regras.js), o mesmo da NAF */
  var FR = typeof module === "object" && module.exports ? require("./furos-regras.js") : root.FurosRegras;

  var SEMITONS_ESCALA_MAIOR = [2, 4, 5, 7, 9, 11];
  var NOMES = ["Dó", "Dó#", "Ré", "Ré#", "Mi", "Fá", "Fá#", "Sol", "Sol#", "Lá", "Lá#", "Si"];

  /* Tons de pífano: nota grave (todos os furos fechados), em número MIDI. */
  var TONS = [
    { id: "sol-agudo", midi: 79 },
    { id: "fas-agudo", midi: 78 },
    { id: "fa-agudo", midi: 77 },
    { id: "mi-agudo", midi: 76 },
    { id: "res-agudo", midi: 75 },
    { id: "re-agudo", midi: 74 },
    { id: "dos", midi: 73 },
    { id: "do", midi: 72 },
    { id: "si", midi: 71 },
    { id: "las", midi: 70 },
    { id: "la", midi: 69 },
    { id: "sols", midi: 68 },
    { id: "sol", midi: 67 },
    { id: "fas", midi: 66 },
    { id: "fa", midi: 65 },
    { id: "mi", midi: 64 },
    { id: "res", midi: 63 },
    { id: "re-grave", midi: 62 },
    { id: "dos-grave", midi: 61 },
    { id: "do-grave", midi: 60 },
    { id: "si-grave", midi: 59 },
    { id: "las-grave", midi: 58 },
    { id: "la-grave", midi: 57 }
  ];

  /* nome com a oitava científica: Sol 4 = 392 Hz (o Sol do pife em Sol), Lá 4 = 440 Hz */
  function nomeNota(midi) { return NOMES[((midi % 12) + 12) % 12] + " " + (Math.floor(midi / 12) - 1); }
  /* faixa do pife: agudo (Si 4 para cima), médio (Fá 4 a Lá# 4), grave (Mi 4 para baixo) */
  function faixa(midi) { return midi >= 71 ? "agudo" : midi >= 65 ? "médio" : "grave"; }
  TONS.forEach(function (t) { t.nome = nomeNota(t.midi) + " · " + faixa(t.midi); });
  function freqMidi(midi, la) { return la * Math.pow(2, (midi - 69) / 12); }
  function velocidadeSom(tempC) { return (331.3 + 0.606 * tempC) * 1000; } /* mm/s */

  /* Correção da embocadura (furo do sopro). Desde 09/11/2026 alinhada ao motor do app da oficina (Motor Único):
     ajustada em 54 casos (Sol 4, Dó 5, Ré 5; tubo de 15 a 19 mm; parede 2,5 a 4,5 mm; sopro de 0,5 a 0,6 do tubo),
     erro rms 0,8 mm. A fórmula antiga (Flutomat) encurtava demais o tubo com parede grossa e o pife saía agudo.
     "parede" aqui é a chaminé do sopro (parede + porta-lábios). */
  function correcaoEmbocadura(D, parede, embDiam) {
    var r = D / embDiam;
    return r * r * (1.1 * parede + 0.82 * embDiam) + 6.5;
  }
  function correcaoPonta(D) { return 0.6133 * D / 2; }
  function correcaoFechado(D, parede, d) { var r = d / D; return 0.25 * parede * r * r; }
  /* espessura efetiva do furo aberto, para a POSIÇÃO do furo: parede + 0,6 d (ajustada ao motor do app; era 0,75 d) */
  function espessuraEfetiva(parede, d) { return parede + 0.6 * d; }
  /* para o limite de agudo (frequência de corte) continua a de Benade, t + 0,75 d: o alcance e os avisos não mudam */
  function espessuraCorte(parede, d) { return parede + 0.75 * d; }

  /* Bocal cônico (opcional), na parábola de Boehm que a tela desenha: d(x) = D (0,9 + 0,1 (x / Lc)²), x contado da rolha;
     0,9 D na rolha e o diâmetro do corpo a Lc = 1/4 do tubo (da rolha ao pé). A rolha fica a um diâmetro interno do sopro. */
  function fracaoCone(xDaRolha, Lc) { var u = Math.min(xDaRolha / Lc, 1); return 0.9 + 0.1 * u * u; }
  /* Quanto o estreitamento do bocal muda o comprimento que dá a nota f (mm; positivo = o tubo fica mais CURTO).
     O trecho estreito perto do sopro pesa como tubo a mais nas notas graves e como tubo a menos nas agudas (é assim que
     o bocal cônico aproxima as oitavas). Conta de 1ª ordem: −∫ [(d/D)² − 1] cos(2k (x + Ce)) dx, do centro do sopro
     até o fim do estreitamento, com k = 2πf/c. Conferida com um modelo independente de matrizes de transferência
     (tests/pife_cone.test.js, diferença de até 0,8 mm). Antes desta conta, o cone só trocava o diâmetro dentro da
     correção do sopro: isso ALONGAVA o tubo (5 a 10 mm), quando o bocal cônico pede o tubo mais curto. */
  function correcaoCone(D, Ce, Lc, f, c) {
    var fim = Lc - D, k = 2 * Math.PI * f / c, n = 48, soma = 0;
    if (!(fim > 0)) return 0;
    for (var i = 0; i < n; i++) {
      var x = (i + 0.5) * fim / n, g = fracaoCone(x + D, Lc);
      soma += (g * g - 1) * Math.cos(2 * k * (x + Ce));
    }
    return -soma * fim / n;
  }

  function diametroSopro(e) {
    return e.embForma === "oval" ? Math.sqrt((e.embL || e.emb) * (e.embC || e.emb)) : e.emb; /* oval: o redondo de mesma área */
  }

  /* Diâmetro de furo sugerido: proporcional ao tubo, menor nos furos de cima. */
  function furoSugerido(D, indice) {
    var fator = [0.6, 0.58, 0.42, 0.58, 0.55, 0.5][indice]; /* o 3º furo (meio tom) é menor */
    return Math.max(4, Math.round(D * fator * 2) / 2);
  }

  /* Semitons de cada furo acima da nota grave, do pé para a boca: e.semitons (escala escolhida) ou a escala maior. */
  function semitonsDe(e) { return Array.isArray(e.semitons) && e.semitons.length ? e.semitons : SEMITONS_ESCALA_MAIOR; }

  /* Calcula o pífano. entrada: {tom, la, temp, D, parede, emb, furos:[d1..dn] (de baixo para cima),
     semitons:[...] (opcional, mesmo tamanho de furos; padrão = escala maior de 6 furos), aux:[semitons auxiliares]} */
  function calcular(e) {
    var tom = TONS.filter(function (t) { return t.id === e.tom; })[0] || TONS[12];
    var c = velocidadeSom(e.temp);
    var D = e.D, t = e.parede;
    /* furo do sopro redondo (emb) ou oval (embL = largura, atravessando o tubo; embC = comprimento, ao longo dele):
       o diâmetro equivalente é o do furo redondo de mesma área. O porta-lábios aumenta a altura da "chaminé" do sopro. */
    var embD = diametroSopro(e), chamine = t + (e.lip || 0);
    var Ce = correcaoEmbocadura(D, chamine, embD);
    var Cp = correcaoPonta(D);
    var d = e.furos.slice(), semis = semitonsDe(e), n = d.length, aux = e.aux || [];
    var f0 = freqMidi(tom.midi, e.la);
    var fechados = d.map(function (di) { return correcaoFechado(D, t, di); });
    var somaFechados = function (de) { var s = 0; for (var j = de; j < n; j++) s += fechados[j]; return s; };
    /* bocal cônico (opcional, modelo Boehm): correção própria para cada nota (correcaoCone). O estreitamento ocupa 1/4 do
       tubo, e o tubo depende dele: três voltas acertam os dois. Sem cone, a parcela é zero e a conta é a de sempre. */
    var Lc = 0, cone = function (f) { return e.cone ? correcaoCone(D, Ce, Lc, f, c) : 0; };
    if (e.cone) {
      var peReto = c / (2 * f0) - Ce - Cp - somaFechados(0);
      Lc = (D + peReto) / 4;
      for (var volta = 0; volta < 3; volta++) Lc = (D + peReto - cone(f0)) / 4;
    }

    var pe = c / (2 * f0) - Ce - cone(f0) - Cp - somaFechados(0); /* da boca (centro do sopro) até o pé */
    var furos = [];
    var anterior = pe;
    for (var i = 0; i < n; i++) {
      var midi = tom.midi + semis[i];
      var f = freqMidi(midi, e.la);
      var meia = c / (2 * f);
      var base = meia - Ce - cone(f) - somaFechados(i + 1);
      var te = espessuraEfetiva(t, d[i]);
      var x = base - 10, s = 0, Cop = 0;
      for (var k = 0; k < 200; k++) {
        s = Math.max(anterior - x, 0.5);
        if (i === 0) {
          Cop = te / (Math.pow(d[i] / D, 2) + te / s);
        } else {
          Cop = s / 2 * (Math.sqrt(1 + 4 * (te / s) * Math.pow(D / d[i], 2)) - 1);
        }
        var novo = base - Cop;
        if (Math.abs(novo - x) < 0.001) { x = novo; break; }
        x = novo;
      }
      s = anterior - x;
      var fc = c / (2 * Math.PI) * (d[i] / D) / Math.sqrt(espessuraCorte(t, d[i]) * Math.max(s, 0.5));
      furos.push({
        indice: i, nota: nomeNota(midi), midi: midi, freq: f, diametro: d[i],
        daBoca: x, doPe: pe - x, espaco: s, corte: fc, razaoCorte: fc / f
      });
      if (aux.indexOf(semis[i]) >= 0) furos[furos.length - 1].aux = true; /* furo auxiliar, fora da escala */
      anterior = x;
    }
    return {
      cone: e.cone ? { sopro: D * fracaoCone(D, Lc), rolha: D * 0.9, inicio: Lc, correcao: cone(f0) } : null,
      tom: tom, f0: f0, velocidade: c, correcaoEmbocadura: Ce, correcaoPonta: Cp,
      bocaAoPe: pe, rolha: D * 1.0, furos: furos, avisos: avisos(e, pe, furos)
    };
  }

  /* Parede ideal (Igor, 13/10): 4 mm no Sol 4 com tubo de 18 mm; proporcional ao diâmetro interno nos outros tons */
  function paredeIdeal(D) { return Math.round(4 * D / 18 * 2) / 2; }

  /* Avisos com o tipo e o campo de cada um (a tela mostra cada aviso junto do campo certo). Os textos e a ordem são os de
     sempre: avisos() devolve só os textos, e é isso que calcular() entrega (as fixtures conferem). */
  function avisosItens(e, pe, furos) {
    var lista = [], ideal = paredeIdeal(e.D);
    var add = function (tipo, campo, texto, furo) { var a = { tipo: tipo, campo: campo, texto: texto }; if (furo !== undefined) a.furo = furo; lista.push(a); };
    if (e.parede + (e.lip || 0) < ideal * 0.75) add("parede-fina", "parede", "Parede fina para esse tubo (o ideal é perto de " + String(ideal).replace(".", ",") + " mm): no furo do sopro, um porta-lábios ajuda a dar mais sustentação ao som.");
    furos.forEach(function (h) {
      var n = (h.indice + 1) + "º furo (" + h.nota + ")";
      if (h.diametro > e.D * 0.85) add("furo-grande", "furo", n + ": furo quase do tamanho do tubo. Use um tubo mais largo ou um furo menor.", h.indice);
      if (h.razaoCorte < 1.4) add("furo-fraco", "furo", n + ": furo pequeno para essa distância; a nota pode sair fraca ou abafada. Aumente o furo.", h.indice);
    });
    /* furos encostados: a mesma regra do ajuste automático (folga entre as bordas) */
    apertos(e, furos).forEach(function (a) {
      var h = furos[a.furos[a.furos.length - 1]], n = (h.indice + 1) + "º furo (" + h.nota + ")";
      if (a.tipo === "vizinhos") add("perto-vizinho", "furo", n + ": muito perto do furo de baixo. Diminua os furos ou use outro tom.", h.indice);
      else if (a.tipo === "pe") add("perto-pe", "furo", n + ": muito perto do pé. Diminua esse furo ou use outro tom.", h.indice);
      else add("perto-sopro", "furo", n + ": muito perto do furo do sopro. Use um tubo mais fino ou outro tom.", h.indice);
    });
    var maior = Math.max.apply(null, furos.slice(1).map(function (h) { return h.espaco; }));
    if (maior > 45) add("espaco-45", "geral", "Há furos com mais de 4,5 cm entre si: pode ficar difícil para mãos pequenas. Diminuir esses furos aproxima as posições.");
    if (diametroSopro(e) > e.D * 0.75) add("sopro-grande", "emb", "Furo do sopro grande para esse tubo: o som fica mais aberto mas mais difícil. O comum é entre 50% e 65% do diâmetro interno.");
    if (pe < 150) add("tubo-curto", "geral", "Tubo muito curto para esse tom.");
    return lista;
  }
  function avisos(e, pe, furos) { return avisosItens(e, pe, furos).map(function (a) { return a.texto; }); }

  /* Furos encostados: folga entre as bordas menor que a mínima (vizinhos, 1º furo e o pé, último furo e o sopro).
     Devolve [{tipo: "vizinhos"|"pe"|"boca", furos: [índices], falta: mm}]. */
  function apertos(e, furos) {
    var g = Aj ? Aj.folgaMinima(e.D) : Math.max(3, 0.15 * e.D), n = furos.length, lista = [];
    if (!n) return lista;
    var gp = furos[0].espaco - furos[0].diametro / 2;
    if (gp < g) lista.push({ tipo: "pe", furos: [0], falta: g - gp });
    for (var i = 1; i < n; i++) {
      var gv = furos[i].espaco - (furos[i].diametro + furos[i - 1].diametro) / 2;
      if (gv < g) lista.push({ tipo: "vizinhos", furos: [i - 1, i], falta: g - gv });
    }
    var embC = e.embForma === "oval" ? (e.embC || e.emb) : e.emb, top = furos[n - 1];
    var gb = top.daBoca - top.diametro / 2 - embC / 2;
    if (gb < g) lista.push({ tipo: "boca", furos: [n - 1], falta: g - gb });
    return lista;
  }

  /* Ajuste automático (pedido do Igor): parte dos furos ideais (e.furos) e muda o tamanho só dos que ficariam encostados,
     recalculando as posições pela conta normal (as notas continuam afinadas). Furo de 3,5 mm (ou 25% do tubo) até 80%
     do tubo. Devolve {diametros, ideal, ajustados: [{indice, de, para}], ok, falta}. */
  function ajustarFuros(e) {
    var lim = Aj.limites(e.D, 0.8);
    return Aj.ajustar(e.furos, function (d) {
      var t = Object.assign({}, e, { furos: d }), a = apertos(t, calcular(t).furos), falta = 0, env = [];
      a.forEach(function (x) { falta += x.falta; x.furos.forEach(function (i) { if (env.indexOf(i) < 0) env.push(i); }); });
      return { falta: falta, envolvidos: env };
    }, lim);
  }

  /* Ajuste fino: a nota saiu 'cents' (positivo = alta, negativo = baixa). Retorna a orientação. */
  function ajuste(e, indice, cents) {
    var r = calcular(e);
    var h = r.furos[indice];
    var fReal = h.freq * Math.pow(2, cents / 1200);
    /* comprimento a mais (ou a menos) que o furo está se comportando */
    var c = r.velocidade;
    var delta = c / (2 * fReal) - c / (2 * h.freq); /* + = está "longo" (nota baixa) */
    if (Math.abs(cents) < 5) return { tipo: "ok", texto: cents === 0 ? "Marcou 0: a nota está afinada, não precisa mexer." : "Diferença pequena (menos de 5 cents): dá para corrigir no sopro, sem mexer no furo." };
    if (delta > 0) {
      var lo = h.diametro, hi = e.D * 0.95, alvo = h.daBoca + delta, novo = null;
      for (var k = 0; k < 60; k++) {
        var m = (lo + hi) / 2;
        var tent = JSON.parse(JSON.stringify(e)); tent.furos[indice] = m;
        var x = calcular(tent).furos[indice].daBoca;
        if (x < alvo) lo = m; else hi = m;
        novo = m;
      }
      if (novo >= e.D * 0.94) return { tipo: "subir", texto: "A nota está baixa demais para corrigir só alargando. Furo novo cerca de " + delta.toFixed(1) + " mm mais perto da boca." };
      return { tipo: "alargar", diametro: novo, texto: "A nota está baixa: alargue o furo de " + h.diametro.toFixed(1) + " para cerca de " + novo.toFixed(1) + " mm, aos poucos (lixa enrolada), conferindo no afinador. Alargar mais para o lado da boca sobe mais a nota." };
    }
    return { tipo: "baixar", texto: "A nota está alta: o furo ficou " + (-delta).toFixed(1) + " mm alto demais. Para corrigir, preencha a parte de cima do furo (cola com pó de madeira ou cera) e alargue para baixo; na próxima flauta, fure " + (-delta).toFixed(1) + " mm mais perto do pé." };
  }

  /* Diâmetro interno indicado para o tom (testes práticos do Igor, 13/10): Ré grave 22 mm, Ré agudo 14 mm; entre e
     além deles, a mesma proporção a cada semitom (curva geométrica). Arredondado a 0,5 mm. */
  function tuboSugerido(tomId) {
    var tom = TONS.filter(function (t) { return t.id === tomId; })[0] || TONS[12];
    var x = 22 * Math.pow(14 / 22, (tom.midi - 62) / 12);
    return Math.round(x * 2) / 2;
  }

  /* Furos sugeridos: o padrão que o Igor usa no Sol 4 com tubo de 18 mm (do pé para a boca: 8, 10, 7, 10, 10, 10),
     na mesma proporção do diâmetro interno do tubo para qualquer tom; mm inteiros. Em outra escala ou outra quantidade
     de furos vale a mesma regra (a do app): o furo do pé tem 8, o furo que fica meio tom acima do de baixo tem 7
     (como o 3º furo da escala maior) e os outros 10. */
  var TUBO_PADRAO = 18;
  function padraoFuros(semis) {
    return semis.map(function (st, i) { return i === 0 ? 8 : st - semis[i - 1] === 1 ? 7 : 10; });
  }
  function otimizarFuros(e) {
    var tent = JSON.parse(JSON.stringify(e)), max = Math.max(4, Math.floor(e.D * 0.8)), semis = semitonsDe(e);
    tent.semitons = semis;
    tent.furos = padraoFuros(semis).map(function (d) { return Math.max(4, Math.round(d * e.D / TUBO_PADRAO)); });
    /* tubo fino: o arredondamento pode juntar dois furos; o de baixo cresce 1 mm (e desce) até haver 4 mm entre as bordas */
    for (var volta = 0; volta < 20; volta++) {
      var r = calcular(tent), mudou = false;
      for (var i = 1; i < tent.furos.length; i++) {
        if (r.furos[i].espaco < (tent.furos[i] + tent.furos[i - 1]) / 2 + 4 && tent.furos[i - 1] < max) { tent.furos[i - 1] += 1; mudou = true; break; }
      }
      if (!mudou) break;
    }
    return tent.furos;
  }

  /* Tamanho sugerido dos furos por regras (o mesmo gerador da NAF): parte do padrão de sempre, na proporção do tubo, e escolhe de
     0,5 em 0,5 mm a disposição com furos que dão voz e que o dedo fecha, dedos da mesma mão ao alcance, vãos regulares, madeira
     entre furos e agudos fáceis. O tubo é o que a pessoa pôs (ou o do tom); aqui ele não muda. */
  function sugerirFuros(e) {
    if (!FR) return otimizarFuros(e);
    var semis = semitonsDe(e), n = semis.length;
    var g = FR.gerar({ n: n, bore: e.D, tipo: "pifano", madeira: n !== 6, padrao: n === 6, base: FR.padrao("pifano", n, semis, e.D),
      avaliar: function (d) {
        var t = Object.assign({}, e, { semitons: semis, furos: d }), r = calcular(t), f = 0;
        apertos(t, r.furos).forEach(function (x) { f += x.falta; });
        return { ok: true, pos: r.furos.map(function (h) { return h.doPe; }), razao: r.furos.map(function (h) { return h.razaoCorte; }), falta: f };
      } });
    return g.diametros;
  }

  var api = { sugerirFuros: sugerirFuros, avisosItens: avisosItens, apertos: apertos, ajustarFuros: ajustarFuros, SEMITONS_ESCALA_MAIOR: SEMITONS_ESCALA_MAIOR, padraoFuros: padraoFuros, paredeIdeal: paredeIdeal, diametroSopro: diametroSopro, TONS: TONS, calcular: calcular, otimizarFuros: otimizarFuros, tuboSugerido: tuboSugerido, ajuste: ajuste, furoSugerido: furoSugerido, nomeNota: nomeNota, freqMidi: freqMidi };
  if (typeof module === "object" && module.exports) module.exports = api; else root.PifeCalc = api;
})(this);
