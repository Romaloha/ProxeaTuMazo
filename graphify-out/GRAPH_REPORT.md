# Graph Report - Crea_tu_proxy  (2026-12-15)

## Corpus Check
- 8 files · ~14,313 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 124 nodes · 268 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2f178266`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- buscar
- generar_pdf.py
- app.js
- Crea tu proxy
- pintar
- descargar_reversos.py
- app.js
- dibujarReverso
- opciones
- pintarGaleria
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `buscar()` - 14 edges
2. `generarPdf()` - 14 edges
3. `pintarGaleria()` - 12 edges
4. `main()` - 10 edges
5. `opciones()` - 9 edges
6. `sf()` - 8 edges
7. `Crea tu proxy` - 8 edges
8. `mm()` - 7 edges
9. `pintar()` - 7 edges
10. `masVersiones()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `buscar()` --calls--> `norm()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 0_
- `coincideBusqueda()` --calls--> `norm()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 9_
- `valida()` --calls--> `caras()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 4_
- `pintarGaleria()` --calls--> `caras()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 4 → community 9_
- `anadirImpresion()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 8 → community 0_

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "buscar"
Cohesion: 0.19
Nodes (18): anadirImpresion(), buscar(), buscarOracle(), coleccion(), esLenta(), impresionesDe(), leerLista(), masVersiones() (+10 more)

### Community 1 - "generar_pdf.py"
Cohesion: 0.21
Nodes (13): card_json(), card_with_bleed(), cut_xs(), cut_ys(), draw_back(), draw_cut_marks(), faces_for(), get() (+5 more)

### Community 2 - "app.js"
Cohesion: 0.25
Nodes (9): aCartaRb(), buscarRiftbound(), catalogoRb(), claveRb(), nombreBaseRb(), norm(), progreso(), puntosRb() (+1 more)

### Community 3 - "Crea tu proxy"
Cohesion: 0.17
Nodes (11): Buscar versiones y estilos, Crea tu proxy, Créditos, Cómo elige la impresión, Formato del PDF (preset «Imprenta»), Opciones, Probarla en tu ordenador, Publicarla con GitHub Pages (+3 more)

### Community 4 - "pintar"
Cohesion: 0.40
Nodes (6): abrirGaleria(), caras(), elegida(), etiqueta(), hojas(), pintar()

### Community 5 - "descargar_reversos.py"
Cohesion: 0.19
Nodes (6): info(), main(), pedir(), recortar(), main(), recortar()

### Community 6 - "app.js"
Cohesion: 0.18
Nodes (10): cargarImagen(), galFiltro, jpegConSangrado(), LISTAS, MALOS_SETS, MAZOS, PRESETS, RB_PROMO (+2 more)

### Community 7 - "dibujarReverso"
Cohesion: 0.32
Nodes (12): conReversos(), dibujarMarcoArte(), dibujarReverso(), generarPdf(), hueco(), marcasCorte(), mm(), montaje() (+4 more)

### Community 8 - "opciones"
Cohesion: 0.32
Nodes (8): alCambiarOpciones(), cargarCatalogo(), elegirArte(), juego(), limitar(), opciones(), pintarNotaCorte(), pintarResumen()

### Community 9 - "pintarGaleria"
Cohesion: 0.38
Nodes (7): chips(), coincideBusqueda(), estilosDe(), impresionPedida(), mismoNumero(), pintarGaleria(), textoBusqueda()

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Not enough signal to generate questions. This usually means the corpus has no AMBIGUOUS edges, no bridge nodes, no INFERRED relationships, and all communities are tightly cohesive. Add more files or run with --mode deep to extract richer edges._