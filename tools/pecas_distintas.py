"""Irlandesa: uma flauta por card, sem a mesma flauta repetida com datas diferentes.

Pedido do Igor (12/12/2026): "a seção irlandesas do meu site está tudo praticamente a mesma flauta com datas
diferentes". Os cards vinham um por post do Instagram, e a mesma flauta foi postada várias vezes.

Confere em irlandesa.html e nas irlandesas da galeria.html:
  1. todo card está em tests/fixtures/pecas_irlandesa.json e aponta para uma peça;
  2. dois cards não mostram a mesma peça (nem um card antigo que era repetição volta);
  3. a legenda cita a madeira da peça;
  4. nenhuma foto se repete (hash perceptual dHash 64 bits, distância <= 6), nem dentro do card nem entre cards;
  5. a página tem ao menos 3 madeiras diferentes.
Uso: python tools/pecas_distintas.py [pagina.html ...]   (sai com erro se falhar)
"""
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
FX = json.loads((RAIZ / "tests" / "fixtures" / "pecas_irlandesa.json").read_text(encoding="utf-8"))
LIMIAR = 6


def sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")


def dhash(caminho):
    im = Image.open(caminho).convert("L").resize((9, 8), Image.LANCZOS)
    px = list(im.tobytes())
    bits = 0
    for y in range(8):
        for x in range(8):
            bits = (bits << 1) | (px[y * 9 + x] > px[y * 9 + x + 1])
    return bits


def cards_irlandesa(pagina):
    texto = pagina.read_text(encoding="utf-8")
    for m in re.finditer(r'<article id="(p-[0-9a-f]+)" class="[^"]*" data-c="irlandesa"[^>]*>(.*?)</article>', texto, re.S):
        fotos = list(dict.fromkeys(re.findall(r'href="img/c/([0-9a-f]+)\.jpg"', m.group(2))))
        cap = html.unescape(re.search(r'<p class="cap">(.*?)</p>', m.group(2), re.S).group(1))
        yield m.group(1), fotos, cap


def confere(pagina):
    falhas = []
    cards = list(cards_irlandesa(pagina))
    vistas, hashes, madeiras = {}, [], set()
    for cid, fotos, cap in cards:
        peca = FX["cards"].get(cid)
        if peca is None:
            antigo = FX["removidos"].get(cid)
            falhas.append(f"{cid}: card fora da lista" + (f" (era repetição de {antigo})" if antigo else " de peças conferidas"))
            peca = antigo
        if peca is None:
            continue
        if peca in vistas:
            falhas.append(f"{cid} e {vistas[peca]}: a mesma flauta ({peca}) em dois cards")
        vistas[peca] = cid
        madeira = FX["pecas"][peca]["madeira"]
        madeiras.add(madeira)
        if sem_acento(madeira) not in sem_acento(cap):
            falhas.append(f"{cid}: a legenda não cita {madeira}")
        for f in fotos:
            arq = RAIZ / "img" / "c" / f"{f}.jpg"
            if not arq.exists():
                falhas.append(f"{cid}: foto inexistente img/c/{f}.jpg")
                continue
            h = dhash(arq)
            for (outro_card, outra_foto, oh) in hashes:
                d = bin(h ^ oh).count("1")
                if d <= LIMIAR:
                    falhas.append(f"{cid} {f} ~ {outro_card} {outra_foto}: foto repetida (dHash {d})")
            hashes.append((cid, f, h))
    if len(madeiras) < 3:
        falhas.append(f"só {len(madeiras)} madeira(s): {sorted(madeiras)}")
    return len(cards), falhas


def main(argv):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    paginas = [Path(p) for p in argv] or [RAIZ / "irlandesa.html", RAIZ / "galeria.html"]
    total = 0
    for pg in paginas:
        n, falhas = confere(pg)
        print(f"{pg.name}: {n} cards de irlandesa, {len(falhas)} falha(s)")
        for f in falhas:
            print("  FALHOU:", f)
        total += len(falhas)
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
