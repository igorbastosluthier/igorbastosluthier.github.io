"""Gera tests/fixtures/pife_cone_ref.json: a referência independente do bocal cônico, usada por tests/pife_cone.test.js.

Modelo de matrizes de transferência escrito à parte (não usa pife-calc.js nem o motor do app). Para cada nota, acha o tubo
liso (sem furos dos dedos) que soa essa nota com o canal reto e com o bocal em parábola (0,9 D na rolha, D a 1/4 do tubo,
a mesma curva que a calculadora desenha), com o MESMO furo do sopro e o MESMO lábio. A diferença de comprimento é o efeito
do bocal cônico: delta_ref_mm > 0 quer dizer que, com o cone, o tubo que dá a nota é mais CURTO.

Rodar (na raiz do site):  python tests/gen_pife_cone_ref.py        (uns 15 s; só biblioteca padrão)

Fórmulas (lidas nas fontes):
  - tubo com perdas na parede: gama = k (eps + j (1 + eps)), eps = alfa / (a raiz(k)); o mesmo que v = c (1 - 1,65e-3 / (a raiz(f)));
  - furo do sopro tratado como furo lateral aberto perto de uma ponta fechada (a rolha): Lefebvre & Scavone, "Characterization
    of woodwind instrument toneholes with the finite element method", JASA 131 (4), 2012, eqs. 3, 7, 8, 31, 32 e 33;
  - pé com parede grossa: Dalmont, Nederveen & Joly, JSV 244 (2001);
  - lábio (parâmetro, igual nos dois tubos): cobre metade da área do furo; orifício redondo de mesma área, com a massa de
    descontinuidade de Kergomard & Garcia (1987) e radiação com anteparo (0,8216 r). O delta quase não depende dele.
"""
import cmath
import json
import math
import pathlib

ALFA = 2.217e-4   # raiz(m)
RHO = 1.18
COBERTURA = 0.5
ESCALA_MAIOR = [0, 2, 4, 5, 7, 9, 11]
# (rótulo, nota grave em MIDI, tubo, parede, furo do sopro, temperatura)
CASOS = [("Sol 4, tubo 18, parede 4, sopro 10", 67, 18.0, 4.0, 10.0, 25.0),
         ("Lá 4, tubo 17, parede 4, sopro 9", 69, 17.0, 4.0, 9.0, 25.0),
         ("Lá 4, tubo 16,8, parede 4, sopro 11,9", 69, 16.8, 4.0, 11.9, 26.0),
         ("Dó 5, tubo 15,5, parede 3,5, sopro 8", 72, 15.5, 3.5, 8.0, 25.0),
         ("Ré 5, tubo 14, parede 3, sopro 7", 74, 14.0, 3.0, 7.0, 25.0),
         ("Ré 4, tubo 22, parede 5, sopro 12", 62, 22.0, 5.0, 12.0, 25.0)]


def c_som(temp):
    return 331.3 + 0.606 * temp   # m/s, a mesma conta da calculadora


def z0(raio):
    return RHO * 346.0 / (math.pi * raio * raio)


def cilindro(k, comp, raio):
    eps = ALFA / (raio * math.sqrt(k))
    g = k * complex(eps, 1.0 + eps) * comp
    zc = z0(raio) * complex(1.0 + eps, -eps)
    return (cmath.cosh(g), zc * cmath.sinh(g), cmath.sinh(g) / zc, cmath.cosh(g))


def vezes(m, n):
    return (m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3])


def furo_do_sopro(k, d_furo, altura, d_canal):
    """Impedância em série (Za) e admitância em derivação (Ys) do furo do sopro com o lábio cobrindo COBERTURA da área."""
    b, a = d_furo / 2.0, d_canal / 2.0
    dl = b / a
    ka, kb = k * a, k * b
    tm = 0.125 * b * dl * (1.0 + 0.207 * dl ** 3)
    ti = b * (0.822 + dl * (-0.095 + dl * (-1.566 + dl * (2.138 + dl * (-1.640 + dl * 0.502)))))
    ti *= 1.0 + (1.0 - 4.56 * dl + 6.55 * dl * dl) * ka * (0.17 + ka * (0.92 + ka * (0.16 - 0.29 * ka)))
    ta = (-0.35 + 0.06 * math.tanh(2.7 * altura / b)) * b * dl * dl
    al = math.sqrt(1.0 - COBERTURA)
    poli = 0.09616 * al ** 6 - 0.12386 * al ** 5 + 0.03816 * al ** 4 + 0.0809 * al ** 3 - 0.353 * al + 0.26164
    te = altura + tm + math.pi * b * poli / al + 0.8216 * b / al
    ys = 1.0 / (z0(b) * complex(0.25 * kb * kb / (1.0 - COBERTURA), k * ti + math.tan(k * te)))
    return 1j * z0(b) * dl * dl * k * ta, ys


def impedancia(f, comp, diam, rolha, sopro, parede, temp, passo=2.0):
    """Impedância vista de fora do furo do sopro. comp e rolha em mm; diam(x) dá o diâmetro (mm) a x mm do centro do sopro."""
    k = 2.0 * math.pi * f / c_som(temp)

    def trecho(x0, x1):
        m = (1.0, 0.0, 0.0, 1.0)
        n = max(1, int(math.ceil((x1 - x0) / passo)))
        h = (x1 - x0) / n
        for i in range(n):
            m = vezes(m, cilindro(k, h / 1000.0, diam(x0 + (i + 0.5) * h) / 2000.0))
        return m
    a = diam(comp) / 2000.0
    ab = a / (a + parede / 1000.0)
    z_pe = z0(a) * complex(0.25 * (k * a) ** 2, math.tan(k * a * (0.8216 + ab * (0.6133 - 0.8216) + 0.057 * ab * (1.0 - ab ** 5))))
    m = trecho(0.0, comp)
    z_baixo = (m[0] * z_pe + m[1]) / (m[2] * z_pe + m[3])
    mc = trecho(-rolha, 0.0)
    z_cima = mc[3] / mc[2]
    za, ys = furo_do_sopro(k, sopro / 1000.0, parede / 1000.0, diam(0.0) / 1000.0)
    return 1.0 / ys + 1.0 / (1.0 / (z_baixo + za / 2.0) + 1.0 / (z_cima + za / 2.0))


def nota(alvo, *geo):
    """Frequência tocada: zero da reatância (de negativa para positiva) mais perto do alvo."""
    lo, hi, n = alvo * 0.88, alvo * 1.14, 40
    fs = [lo * (hi / lo) ** (i / n) for i in range(n + 1)]
    xs = [impedancia(f, *geo).imag for f in fs]
    melhor = None
    for i in range(n):
        if xs[i] < 0.0 <= xs[i + 1]:
            a, b = fs[i], fs[i + 1]
            for _ in range(34):
                m = 0.5 * (a + b)
                if impedancia(m, *geo).imag < 0:
                    a = m
                else:
                    b = m
            r = 0.5 * (a + b)
            if melhor is None or abs(math.log(r / alvo)) < abs(math.log(melhor / alvo)):
                melhor = r
    return melhor


def tubo_que_da(f, D, parede, sopro, temp, lc):
    """Comprimento (centro do sopro ao pé) do tubo liso que soa f. lc = None: canal reto; senão, bocal em parábola até lc da rolha."""
    rolha = D
    meia = c_som(temp) * 1000.0 / (2.0 * f)
    comp = meia - (D / sopro) ** 2 * (1.1 * parede + 0.82 * sopro) - 6.5 - 0.3 * D
    diam = (lambda x: D) if lc is None else (lambda x: D * (0.9 + 0.1 * min(max((x + rolha) / lc, 0.0), 1.0) ** 2))
    for _ in range(6):
        g = nota(f, comp, diam, rolha, sopro, parede, temp)
        novo = meia - (c_som(temp) * 1000.0 / (2.0 * g) - comp)
        if abs(novo - comp) < 0.005:
            return novo
        comp = novo
    return comp


def main():
    casos = []
    for rotulo, midi, D, parede, sopro, temp in CASOS:
        f0 = 440.0 * 2 ** ((midi - 69) / 12.0)
        reto0 = tubo_que_da(f0, D, parede, sopro, temp, None)
        lc = (D + reto0) / 4.0
        for _ in range(3):   # o estreitamento ocupa 1/4 do tubo, e o tubo depende dele
            lc = (D + tubo_que_da(f0, D, parede, sopro, temp, lc)) / 4.0
        notas = []
        for st in ESCALA_MAIOR:
            f = f0 * 2 ** (st / 12.0)
            delta = tubo_que_da(f, D, parede, sopro, temp, None) - tubo_que_da(f, D, parede, sopro, temp, lc)
            notas.append({"semitons": st, "hz": round(f, 3), "delta_ref_mm": round(delta, 2)})
        casos.append({"caso": rotulo, "midi": midi, "D": D, "parede": parede, "emb": sopro, "temp": temp, "notas": notas})
        print(rotulo + ": " + " ".join("%+.2f" % n["delta_ref_mm"] for n in notas))
    saida = {"origem": "tests/gen_pife_cone_ref.py: modelo independente de matrizes de transferência; tubo liso com o bocal em "
                       "parábola x tubo reto, mesmo furo do sopro e mesmo lábio",
             "leitura": "delta_ref_mm > 0: com o bocal cônico, o tubo que dá a nota é mais curto",
             "casos": casos}
    destino = pathlib.Path(__file__).resolve().parent / "fixtures" / "pife_cone_ref.json"
    destino.write_text(json.dumps(saida, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("casos:", len(casos), "->", destino)


if __name__ == "__main__":
    main()
