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
2. Elige las opciones de impresión (ver abajo) y pulsa **Buscar cartas**. Para cada carta elige la mejor impresión.
3. Pulsa en una carta para ver **todas sus versiones** en una galería. El botón «Buscar más versiones» añade otros idiomas y las de baja resolución.
4. Pulsa **Generar PDF** y se descarga `Crea_tu_proxy.pdf`.

### Opciones

- **Formato de corte**
  - *Imprenta con guillotina*: 2 mm de sangrado, 4 mm entre cartas y marcas cortas en el margen.
  - *Cartas juntas*: sin hueco entre cartas y con líneas de corte que cruzan el margen hasta el borde de la hoja, para cortar con cizalla o tijera (4 cortes a lo ancho y 4 a lo alto).
  - *Personalizado*: tú eliges el sangrado, la separación y el tipo de marcas.
- **Reverso**: negro con marco dorado; «Proxy · Not for sale» (diseño propio que deja claro que es un proxy); negro liso; **arte clásico en dominio público** (14 obras de Mucha, Haeckel, John Bauer, Hokusai, Bierstadt y John Martin, con borde y marco dorado opcionales); **tu propia imagen** (se recorta a 63 × 88 mm y no sale de tu navegador); o sin reversos. No se ofrece el reverso oficial de Magic ni imitaciones de él.
- **Cartas de doble cara** (transformables y MDFC): la trasera en el reverso de la misma carta, como la original; como carta aparte; o solo la delantera. Se detectan con los datos de Scryfall: una carta es de doble cara cuando su `layout` es `transform`, `modal_dfc`… y cada cara (`card_faces`) trae su propia imagen.
- **Volteo**: por el borde largo (lo normal) o por el corto. Los reversos se colocan en espejo para que cada uno caiga detrás de su carta.

### Probarla en tu ordenador

```powershell
py -m http.server 8000 --directory docs
```

Después abre http://localhost:8000

### Publicarla con GitHub Pages

En *Settings → Pages*, elige *Deploy from a branch*, la rama `main` y la carpeta `/docs`. Cada vez que subas cambios a `docs/` la web se actualiza sola.

## Buscar versiones y estilos

Al pulsar una carta o «Ver N versiones» se abre la galería con todas sus versiones. En ella puedes:

- **Buscar** por edición, número, artista, año o estilo: `sld`, `#2117`, `sld 2117`, `secret lair`, `guay`, `2019`…
- **Pegar un enlace de Scryfall**, como `https://scryfall.com/card/sld/2117/island`, para ir directo a esa versión. Si no está en la lista (por ejemplo, porque solo existe en otro idioma), aparece un botón para traerla de Scryfall.
- **Filtrar por estilo**: Normal, Sin borde, Arte completo, Sin texto, Showcase, Arte extendido, Marco antiguo, Secret Lair, Promo / especial o Foil especial. También por idioma. Cada filtro muestra cuántas versiones hay.

Las cartas sin texto (como las tierras de arte de Secret Lair) se pueden elegir, pero nunca salen por defecto.

## Riftbound (League of Legends)

La web tiene dos pestañas: **Magic: The Gathering** y **Riftbound**. La dirección `…/ProxeaTuMazo/#riftbound` abre directamente la de Riftbound, y cada pestaña guarda su propia lista.

- Las cartas y sus imágenes salen de [Riftcodex](https://riftcodex.com), una API abierta y no oficial. Al buscar, la web descarga el catálogo entero (unas 1450 cartas, en un par de segundos) y busca los nombres en él.
- Riftbound solo se publica en inglés, chino y francés, así que las cartas salen en inglés.
- Entiende `1 Jinx, Loose Cannon`, `1 Jinx - Loose Cannon`, `3x Get Excited!` y códigos como `1 OGN-251` o `1 OGN-030a`. Ignora cabeceras como «Legend», «Champion», «Main Deck», «Battlefields» o «Runes».
- Por defecto elige la versión normal de la edición principal. Las promos, el arte alternativo, las firmadas, las sobrenumeradas y las metálicas quedan en el selector y en «Ver N versiones».
- Los campos de batalla son horizontales y se giran 90° para que quepan en el hueco de una carta. Lo mismo pasa con cualquier carta horizontal de Magic.
- El servidor de imágenes de Riot no permite usarlas desde otra web, así que se piden a través de [wsrv.nl](https://wsrv.nl), un proxy de imágenes abierto. Las imágenes son de 744 × 1039 px, unos 300 ppp a 63 × 88 mm.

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

El formato «Cartas juntas» no lleva sangrado y sirve para imprimir y recortar en casa.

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

Reversos de arte: obras en dominio público descargadas de [Wikimedia Commons](https://commons.wikimedia.org). Cada una, con su autor, año y enlace a la fuente, está en `docs/reversos/catalogo.json` y se muestra en la web al elegirla. Para añadir más, edita la lista `OBRAS` de `cli/descargar_reversos.py` (el script comprueba la licencia de cada archivo antes de descargarlo) y ejecuta `py cli/descargar_reversos.py`.

Diseños propios de reverso (generados para el proyecto): guarda las imágenes en `reversos_nuevos/` como `back_01.png`, `back_02.png`… y ejecuta `py cli/importar_reversos.py`. Las recorta a 63 × 88 mm, crea la miniatura y las añade al principio de la galería con el título de la lista `TITULOS` del script. Con estos diseños el marco dorado se desactiva solo, porque ya traen el suyo. El reverso «Proxy · Playtest Copy» es una imagen de la comunidad proxy, de autor desconocido: solo para uso personal.

Datos e imágenes de cartas: [Scryfall API](https://scryfall.com/docs/api) (Magic) y [Riftcodex](https://riftcodex.com) (Riftbound). PDF en el navegador: [pdf-lib](https://pdf-lib.js.org). Magic: The Gathering es una marca de Wizards of the Coast; Riftbound y League of Legends son marcas de Riot Games. Este proyecto no está afiliado a ninguna de las dos.
