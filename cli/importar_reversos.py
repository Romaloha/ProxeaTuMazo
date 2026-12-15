"""
Importa reversos propios (por ejemplo, generados con IA) a la galería de la web.

1. Guarda las imágenes en la carpeta  reversos_nuevos/  (en la raíz del proyecto)
   con nombres back_01.png ... back_20.png (vale .png, .jpg, .jpeg o .webp).
2. Ejecuta:  py cli/importar_reversos.py
3. Cada imagen se recorta a la proporción de la carta (63 x 88 mm), se guarda en
   docs/reversos/ con su miniatura y se añade a docs/reversos/catalogo.json.
   Si vuelves a importar la misma imagen, se sustituye (no se duplica).

Las imágenes que no estén en la lista TITULOS se importan con el nombre del archivo como título.
"""
import json
import re
from pathlib import Path

from PIL import Image

BASE = Path(__file__).resolve().parent.parent
ORIGEN = BASE / "reversos_nuevos"
DEST = BASE / "docs" / "reversos"
W, H = 800, 1117
TW, TH = 240, 335

TITULOS = {
    0: ("Proxy · Playtest Copy", "Proxy"),
    1: ("El Anillo", "Tierra Media"),
    2: ("El Árbol Blanco", "Tierra Media"),
    3: ("Broche élfico", "Tierra Media"),
    4: ("La puerta de la montaña", "Tierra Media"),
    5: ("La puerta redonda", "Tierra Media"),
    6: ("Dragón y su tesoro", "Fantasía"),
    7: ("Círculo arcano", "Magia"),
    8: ("Astrolabio celeste", "Cielo"),
    9: ("Lirios art nouveau", "Art nouveau"),
    10: ("Yggdrasil", "Nórdico"),
    11: ("Olas y grulla", "Japón"),
    12: ("Engranajes steampunk", "Steampunk"),
    13: ("Kraken y ancla", "Mar"),
    14: ("Rosetón gótico", "Gótico"),
    15: ("Ciervo del bosque", "Bosque"),
    16: ("Templo del sol", "Desierto"),
    17: ("Geoda de cristal", "Cristal"),
    18: ("Fénix", "Fuego"),
    19: ("Palacio de hielo", "Hielo"),
    20: ("Mandala sagrado", "Geometría"),
    21: ("Dragón del sello arcano", "Fantasía"),
    22: ("El Anillo (versión 2)", "Tierra Media"),
    23: ("El Árbol Blanco (versión 2)", "Tierra Media"),
    24: ("La puerta redonda (versión 2)", "Tierra Media"),
    25: ("Dragón y su tesoro (versión 2)", "Fantasía"),
    26: ("Proxy · Escarabajo", "Proxy"),
}


def recortar(im, w, h):
    esc = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * esc), round(im.height * esc)), Image.LANCZOS)
    x = (im.width - w) // 2
    y = (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def main():
    archivos = sorted(p for p in ORIGEN.glob("*") if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"))
    if not archivos:
        print(f"No hay imágenes en {ORIGEN}")
        return
    catalogo_path = DEST / "catalogo.json"
    catalogo = json.loads(catalogo_path.read_text(encoding="utf-8")) if catalogo_path.exists() else []
    for p in archivos:
        m = re.search(r"(\d+)", p.stem)
        n = int(m.group(1)) if m else None
        titulo, tema = TITULOS.get(n, (p.stem.replace("_", " ").capitalize(), "Original"))
        id_ = f"propio-{n:02d}" if n is not None else "propio-" + re.sub(r"[^a-z0-9]+", "-", p.stem.lower())
        im = Image.open(p).convert("RGB")
        if im.width / im.height > 0.80 or im.width / im.height < 0.62:
            print(f"AVISO {p.name}: proporción {im.width}x{im.height}; se recortará bastante")
        if im.height < 1040:
            print(f"AVISO {p.name}: solo {im.height} px de alto; puede verse borrosa impresa")
        recortar(im, W, H).save(DEST / f"{id_}.jpg", "JPEG", quality=88, optimize=True, progressive=True)
        recortar(im, TW, TH).save(DEST / f"{id_}_mini.jpg", "JPEG", quality=80, optimize=True)
        autor = "Reverso de la comunidad proxy (autor desconocido)" if n == 0 else "Diseño original de Crea tu proxy"
        entrada = {"id": id_, "titulo": titulo, "autor": autor, "anio": "2026",
                   "licencia": "Solo para uso personal" if n == 0 else f"Diseño original · {tema}", "fuente": ""}
        catalogo = [o for o in catalogo if o["id"] != id_]
        catalogo.append(entrada)
        print(f"ok {p.name} -> {id_} ({titulo})")
    # primero los reversos «Proxy», luego el resto de diseños propios (en orden) y al final el arte clásico
    propios = sorted((o for o in catalogo if o["id"].startswith("propio-")),
                     key=lambda o: (not o["titulo"].startswith("Proxy"), o["id"]))
    resto = [o for o in catalogo if not o["id"].startswith("propio-")]
    catalogo_path.write_text(json.dumps(propios + resto, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Catálogo: {len(propios)} propios + {len(resto)} de arte clásico")


if __name__ == "__main__":
    main()
