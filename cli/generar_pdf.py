"""
Genera un PDF de proxies listo para Imprenta Soriano.

- A4, 9 cartas por hoja (3x3), carta 63 x 88 mm.
- 2 mm de sangrado por carta (borde replicado, esquinas en negro) y 4 mm entre cortes.
- Marcas de corte en los margenes.
- Paginas impares = frentes, pares = reversos (mismo montaje, espejado para duplex por borde largo).
- Cada lista (mazo) empieza en hoja nueva.

Uso:  py cli/generar_pdf.py salida/proxies.pdf ejemplos/01_frodo_sam.txt ejemplos/02_zimone_nuevas.txt
Formato de cada linea de lista:  cantidad | nombre | set | numero | idioma
"""
import io
import json
import sys
import time
from pathlib import Path

import numpy as np
import pymupdf
import requests
from PIL import Image

BASE = Path(__file__).resolve().parent
CACHE = BASE / "cache"
CACHE.mkdir(exist_ok=True)

# ---------- montaje (mm) ----------
PAGE_W, PAGE_H = 210.0, 297.0
CARD_W, CARD_H = 63.0, 88.0
GAP = 4.0          # separacion entre lineas de corte
BLEED = 2.0        # sangrado por lado
COLS, ROWS = 3, 3
USED_W = COLS * CARD_W + (COLS - 1) * GAP
USED_H = ROWS * CARD_H + (ROWS - 1) * GAP
X0 = (PAGE_W - USED_W) / 2
Y0 = (PAGE_H - USED_H) / 2
JPEG_Q = 90
BLEED_PX = 24      # 2 mm a ~11,8 px/mm (PNG Scryfall 745x1040)

PT = 72 / 25.4


def mm(v):
    return v * PT


def cut_xs():
    xs = []
    for c in range(COLS):
        x = X0 + c * (CARD_W + GAP)
        xs += [x, x + CARD_W]
    return xs


def cut_ys():
    ys = []
    for r in range(ROWS):
        y = Y0 + r * (CARD_H + GAP)
        ys += [y, y + CARD_H]
    return ys


# ---------- Scryfall ----------
S = requests.Session()
S.headers.update({"User-Agent": "ProxyPDF/1.0", "Accept": "application/json;q=0.9,*/*;q=0.8"})


def get(url, binary=False):
    for intento in range(6):
        time.sleep(0.15)
        r = S.get(url, timeout=60)
        if r.status_code == 429:
            time.sleep(2 + intento * 2)
            continue
        r.raise_for_status()
        return r.content if binary else r.json()
    raise RuntimeError(f"Demasiados reintentos: {url}")


def card_json(set_, num, lang):
    f = CACHE / f"{set_}_{num}_{lang}.json".replace("/", "-")
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    data = get(f"https://api.scryfall.com/cards/{set_}/{num}/{lang}")
    f.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


def png(url, key):
    f = CACHE / f"{key}.png"
    if not f.exists():
        f.write_bytes(get(url, binary=True))
    return f


def faces_for(data, key):
    """Devuelve lista de (rotulo, ruta_png). Dos elementos en cartas de doble cara."""
    if "image_uris" in data:
        return [(data["name"], png(data["image_uris"]["png"], key))]
    out = []
    for i, face in enumerate(data["card_faces"]):
        out.append((face["name"], png(face["image_uris"]["png"], f"{key}_f{i}")))
    return out


# ---------- imagen con sangrado ----------
def card_with_bleed(path):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (0, 0, 0, 255))
    bg.alpha_composite(im)                      # esquinas redondeadas -> negro
    arr = np.asarray(bg.convert("RGB"))
    arr = np.pad(arr, ((BLEED_PX, BLEED_PX), (BLEED_PX, BLEED_PX), (0, 0)), mode="edge")
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, "JPEG", quality=JPEG_Q, subsampling=0, dpi=(300, 300))
    return buf.getvalue()


# ---------- dibujo ----------
def slot_rect(col, row, bleed=True):
    x = X0 + col * (CARD_W + GAP)
    y = Y0 + row * (CARD_H + GAP)
    b = BLEED if bleed else 0
    return pymupdf.Rect(mm(x - b), mm(y - b), mm(x + CARD_W + b), mm(y + CARD_H + b))


def draw_cut_marks(page):
    w = 0.3
    bleed_top = Y0 - BLEED
    bleed_left = X0 - BLEED
    for x in cut_xs():
        page.draw_line((mm(x), mm(1.0)), (mm(x), mm(bleed_top - 1.0)), color=(0, 0, 0), width=w)
        page.draw_line((mm(x), mm(PAGE_H - bleed_top + 1.0)), (mm(x), mm(PAGE_H - 1.0)), color=(0, 0, 0), width=w)
    for y in cut_ys():
        page.draw_line((mm(0.5), mm(y)), (mm(bleed_left - 1.0), mm(y)), color=(0, 0, 0), width=w)
        page.draw_line((mm(PAGE_W - bleed_left + 1.0), mm(y)), (mm(PAGE_W - 0.5), mm(y)), color=(0, 0, 0), width=w)


def draw_back(page, col, row):
    """Reverso neutro propio: negro con marco fino y rombo central."""
    outer = slot_rect(col, row, bleed=True)
    page.draw_rect(outer, color=None, fill=(0, 0, 0), width=0)
    card = slot_rect(col, row, bleed=False)
    gold = (0.62, 0.53, 0.33)
    inner = pymupdf.Rect(card.x0 + mm(4), card.y0 + mm(4), card.x1 - mm(4), card.y1 - mm(4))
    page.draw_rect(inner, color=gold, fill=(0.07, 0.07, 0.08), width=0.8, radius=0.06)
    inner2 = pymupdf.Rect(inner.x0 + mm(1.5), inner.y0 + mm(1.5), inner.x1 - mm(1.5), inner.y1 - mm(1.5))
    page.draw_rect(inner2, color=gold, width=0.3, radius=0.05)
    cx, cy = (card.x0 + card.x1) / 2, (card.y0 + card.y1) / 2
    for s, wdt in ((mm(9), 0.9), (mm(6), 0.4)):
        pts = [(cx, cy - s), (cx + s * 0.7, cy), (cx, cy + s), (cx - s * 0.7, cy), (cx, cy - s)]
        page.draw_polyline(pts, color=gold, width=wdt)


# ---------- listas ----------
def read_list(path):
    entries = []
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        qty, name, set_, num, lang = [p.strip() for p in line.split("|")]
        entries.append((int(qty), name, set_.lower(), num, lang.lower()))
    return entries


def main():
    out = Path(sys.argv[1])
    lists = sys.argv[2:]
    problems = []
    decks = []
    for lp in lists:
        imgs = []
        for qty, name, set_, num, lang in read_list(lp):
            data = card_json(set_, num, lang)
            key = f"{set_}_{num}_{lang}"
            real = data.get("name", "")
            alias = [real, data.get("flavor_name", ""), data.get("printed_name", "")]
            if not any(a and (a == name or name.lower() in a.lower()) for a in alias):
                problems.append(f"NOMBRE distinto: lista '{name}' vs Scryfall '{real}' ({key})")
            if data.get("image_status") != "highres_scan":
                problems.append(f"NO highres: {name} ({key}) -> {data.get('image_status')}")
            if data.get("lang") != lang:
                problems.append(f"IDIOMA: {name} ({key}) -> {data.get('lang')}")
            faces = faces_for(data, key)
            for _ in range(qty):
                imgs.extend(faces)
            print(f"ok  {qty} x {name}  [{key}]  caras={len(faces)}")
        decks.append((lp, imgs))

    doc = pymupdf.open()
    jpeg_cache = {}
    summary = []
    for lp, imgs in decks:
        sheets = [imgs[i:i + 9] for i in range(0, len(imgs), 9)]
        summary.append(f"{Path(lp).name}: {len(imgs)} cartas -> {len(sheets)} hojas")
        for sheet in sheets:
            front = doc.new_page(width=mm(PAGE_W), height=mm(PAGE_H))
            for i, (label, path) in enumerate(sheet):
                col, row = i % COLS, i // COLS
                if path not in jpeg_cache:
                    jpeg_cache[path] = card_with_bleed(path)
                front.insert_image(slot_rect(col, row), stream=jpeg_cache[path], keep_proportion=False)
            draw_cut_marks(front)
            back = doc.new_page(width=mm(PAGE_W), height=mm(PAGE_H))
            for i in range(len(sheet)):
                col, row = i % COLS, i // COLS
                draw_back(back, COLS - 1 - col, row)   # espejo para duplex por borde largo
            draw_cut_marks(back)
    doc.save(out, garbage=4, deflate=True)
    size = out.stat().st_size / 1e6
    print("\n".join(summary))
    print(f"Paginas: {doc.page_count}  Tamano: {size:.1f} MB  -> {out}")
    if problems:
        print("\nAVISOS:")
        print("\n".join(problems))
    else:
        print("\nSin avisos: todas highres, nombre e idioma correctos.")


if __name__ == "__main__":
    main()
