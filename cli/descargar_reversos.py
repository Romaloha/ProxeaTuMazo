"""
Descarga de Wikimedia Commons las obras en dominio público que la web ofrece como reversos,
comprueba su licencia, las recorta a la proporción de la carta (63 x 88 mm) y escribe
docs/reversos/catalogo.json con los créditos.

Uso:  py cli/descargar_reversos.py
"""
import io
import json
import time
from pathlib import Path

import requests
from PIL import Image

BASE = Path(__file__).resolve().parent.parent
DEST = BASE / "docs" / "reversos"
API = "https://commons.wikimedia.org/w/api.php"
S = requests.Session()
S.headers.update({"User-Agent": "CreaTuProxy/1.0 (proyecto personal sin animo de lucro)"})

W, H = 800, 1117          # 63 x 88 mm a ~322 ppp
TW, TH = 240, 335         # miniatura para la galería

# id, archivo de Commons, título, autor, año, punto de interés horizontal y vertical (0-1) para el recorte
OBRAS = [
    ("mucha-zodiaco", "File:Alphonse Mucha - Zodiac, 1869.jpg", "Zodiaco", "Alfons Mucha", "1896", 0.5, 0.45),
    ("mucha-la-plume", "File:Alfons Mucha - La Plume, 1896-97.jpg", "La Plume", "Alfons Mucha", "1896", 0.5, 0.4),
    ("mucha-primavera", "File:Alfons Mucha - The Seasons - Spring (1896).jpg", "Las estaciones: primavera", "Alfons Mucha", "1896", 0.5, 0.35),
    ("mucha-otono", "File:Alfons Mucha - The Seasons - Autumn (1896).jpg", "Las estaciones: otoño", "Alfons Mucha", "1896", 0.5, 0.35),
    ("haeckel-medusas", "File:Haeckel Discomedusae 8.jpg", "Discomedusae", "Ernst Haeckel", "1904", 0.5, 0.5),
    ("haeckel-anemonas", "File:Haeckel Actiniae.jpg", "Actiniae", "Ernst Haeckel", "1904", 0.5, 0.5),
    ("haeckel-sifonoforos", "File:Haeckel Stephoidea edit.jpg", "Stephoidea", "Ernst Haeckel", "1904", 0.5, 0.5),
    ("haeckel-murcielagos", "File:Haeckel Chiroptera.jpg", "Chiroptera", "Ernst Haeckel", "1904", 0.5, 0.5),
    ("bauer-troll", "File:John Bauer - Troll på lur (Troll hiding behind cliffs).jpg", "Troll al acecho", "John Bauer", "1915", 0.5, 0.5),
    ("bauer-tuvstarr", "File:John Bauer - Princess Tuvstarr gazing down into the dark waters of the forest tarn. - Google Art Project.jpg", "La princesa Tuvstarr", "John Bauer", "1913", 0.45, 0.5),
    ("hokusai-ola", "File:Great Wave Hokusai BM 1906.1220.0.533 n02.jpg", "La gran ola de Kanagawa", "Katsushika Hokusai", "1831", 0.35, 0.5),
    ("bierstadt-montanas", "File:Albert Bierstadt - Rocky Mountains, \"Lander's Peak\" - 1895.698 - Fogg Museum.jpg", "Las Montañas Rocosas", "Albert Bierstadt", "1863", 0.5, 0.5),
    ("martin-ira", "File:John Martin - The Great Day of His Wrath - Google Art Project.jpg", "El gran día de su ira", "John Martin", "1853", 0.5, 0.5),
    ("martin-pandemonium", "File:John Martin Le Pandemonium Louvre.JPG", "Pandemónium", "John Martin", "1841", 0.55, 0.5),
]


def pedir(params):
    for _ in range(6):
        r = S.get(API, params=params, timeout=60)
        if r.status_code == 429:
            time.sleep(int(r.headers.get("retry-after", "30")) + 2)
            continue
        r.raise_for_status()
        return r.json()
    raise RuntimeError("Commons sigue limitando las peticiones")


def info(titulo):
    r = pedir({"action": "query", "format": "json", "titles": titulo, "prop": "imageinfo",
               "iiprop": "url|size|extmetadata", "iiurlwidth": 1400})
    p = next(iter(r["query"]["pages"].values()))
    ii = p["imageinfo"][0]
    md = ii["extmetadata"]
    return {
        "url": ii.get("thumburl") or ii["url"],
        "pagina": ii["descriptionurl"],
        "licencia": md.get("LicenseShortName", {}).get("value", ""),
    }


def recortar(im, fx, fy, w, h):
    """Recorte tipo «cover» a w x h centrado en el punto de interés (fx, fy)."""
    esc = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * esc), round(im.height * esc)), Image.LANCZOS)
    x = min(max(round(im.width * fx - w / 2), 0), im.width - w)
    y = min(max(round(im.height * fy - h / 2), 0), im.height - h)
    return im.crop((x, y, x + w, y + h))


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    catalogo = []
    for id_, archivo, titulo, autor, anio, fx, fy in OBRAS:
        datos = info(archivo)
        lic = datos["licencia"].lower()
        if not (lic.startswith("public domain") or lic.startswith("pd") or lic == "cc0"):
            print(f"SALTADA {id_}: licencia «{datos['licencia']}»")
            continue
        time.sleep(2)
        r = S.get(datos["url"], timeout=120)
        r.raise_for_status()
        im = Image.open(io.BytesIO(r.content)).convert("RGB")
        recortar(im, fx, fy, W, H).save(DEST / f"{id_}.jpg", "JPEG", quality=86, optimize=True, progressive=True)
        recortar(im, fx, fy, TW, TH).save(DEST / f"{id_}_mini.jpg", "JPEG", quality=80, optimize=True)
        catalogo.append({"id": id_, "titulo": titulo, "autor": autor, "anio": anio,
                         "licencia": "Dominio público", "fuente": datos["pagina"]})
        print(f"ok {id_}  ({im.width}x{im.height}, {datos['licencia']})")
        time.sleep(4)
    (DEST / "catalogo.json").write_text(json.dumps(catalogo, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(catalogo)} reversos en {DEST}")


if __name__ == "__main__":
    main()
