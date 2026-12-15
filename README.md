# Crea tu proxy

Web para convertir una lista de cartas de **Magic: The Gathering** (en español o en inglés) en un **PDF listo para imprimir**: A4, 9 cartas por hoja, cartas de 63 × 88 mm, imágenes en alta resolución de [Scryfall](https://scryfall.com).

Solo es para proxies de uso personal en partidas caseras, no para venderlos ni usarlos en torneos.

## Usar la web

**Úsala online: https://romaloha.github.io/ProxeaTuMazo/**

La web está en `docs/` y funciona entera en el navegador: no necesita servidor ni base de datos.

1. Pega la lista. Entiende estos formatos:
   - `1 Sol Ring`, `1x Sol Ring`, `Sol Ring`, `1 El Anillo Único`
   - `1 Sol Ring (FRC) 21`: exportación de Moxfield, Archidekt o Arena; le da prioridad a esa edición.
   - `1 | Sol Ring | frc | 21 | es`: impresión exacta.
   - `# Nombre del mazo` empieza un mazo nuevo.
2. Pulsa **Buscar cartas**. Para cada carta elige la mejor impresión y puedes cambiarla en su desplegable.
3. Pulsa **Generar PDF** y se descarga `Crea_tu_proxy.pdf`.

### Probarla en tu ordenador

```powershell
py -m http.server 8000 --directory docs
```

Después abre http://localhost:8000

### Publicarla con GitHub Pages

En *Settings → Pages*, elige *Deploy from a branch*, la rama `main` y la carpeta `/docs`. Cada vez que subas cambios a `docs/` la web se actualiza sola.

## Cómo elige la impresión

1. **Nitidez**: solo imágenes `highres_scan`. Si una carta no existe en alta resolución, usa la mejor en baja y te avisa. Nunca usa imágenes de relleno («Localized Image Not Available»).
2. **Español** si existe en alta resolución; si no, inglés.
3. **Arte normal**: penaliza Secret Lair, The List, crossovers, promos, borderless, showcase, extended art y full art. Descarta serializadas, textless, art series y tokens.
4. **Doble cara (MDFC o transformables)**: la cara trasera se imprime como carta aparte, justo después de la delantera.

## Formato del PDF (preset «Imprenta»)

Preparado según los requisitos de Imprenta Soriano (baraja de cartas, 9 por hoja):

- A4, rejilla 3 × 3, cartas de 63 × 88 mm.
- **2 mm de sangrado** por carta (se estira el borde y las esquinas redondeadas se rellenan de negro) y **4 mm entre cortes**.
- Marcas de corte en los márgenes, sin invadir las cartas.
- Páginas impares = frentes y pares = reversos, con el mismo montaje en todas las hojas. El reverso está espejado para imprimir a doble cara por el borde largo.
- Reverso propio, negro con marco dorado o negro liso. No usa el reverso oficial de Magic.

En la imprenta, pide como «páginas totales» el número que muestra la web (frentes + reversos).

El preset «En casa» pone las cartas juntas, sin sangrado, para imprimir y recortar en casa.

## Versión en Python (línea de comandos)

`cli/generar_pdf.py` genera el mismo montaje a partir de listas con impresiones exactas (`cantidad | nombre | set | número | idioma`). Necesita `requests`, `Pillow`, `numpy` y `pymupdf`.

```powershell
py -m pip install requests pillow numpy pymupdf
```

```powershell
py cli/generar_pdf.py salida/proxies.pdf ejemplos/01_frodo_sam.txt ejemplos/02_zimone_nuevas.txt
```

Las imágenes descargadas se guardan en `cli/cache/`, que git no sube.

## Créditos

Datos e imágenes: [Scryfall API](https://scryfall.com/docs/api). PDF en el navegador: [pdf-lib](https://pdf-lib.js.org). Magic: The Gathering es una marca de Wizards of the Coast; este proyecto no está afiliado a Wizards.
