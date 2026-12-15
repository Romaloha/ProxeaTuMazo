# Graph Report - Crea_tu_proxy  (2026-12-15)

## Corpus Check
- 8 files · ~11,838 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 103 nodes · 219 edges · 9 communities (8 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `18bb7565`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sf
- generar_pdf.py
- app.js
- Crea tu proxy
- pintar
- descargar_reversos.py
- buscar
- dibujarReverso
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `generarPdf()` - 14 edges
2. `buscar()` - 13 edges
3. `main()` - 10 edges
4. `sf()` - 7 edges
5. `opciones()` - 7 edges
6. `pintar()` - 7 edges
7. `dibujarReverso()` - 7 edges
8. `mm()` - 7 edges
9. `masVersiones()` - 7 edges
10. `Crea tu proxy` - 6 edges

## Surprising Connections (you probably didn't know these)
- `buscar()` --calls--> `buscarOracle()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 6_
- `card_json()` --calls--> `json`  [EXTRACTED]
  cli/generar_pdf.py →   _Bridges community 1 → community 5_
- `alCambiarOpciones()` --calls--> `pintarResumen()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 4_
- `buscar()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 6_
- `generarPdf()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 7_

## Import Cycles
- None detected.

## Communities (9 total, 1 thin omitted)

### Community 0 - "sf"
Cohesion: 0.24
Nodes (10): buscarOracle(), coleccion(), esLenta(), mejorCoincidencia(), nivelCoincidencia(), norm(), qs(), sf() (+2 more)

### Community 1 - "generar_pdf.py"
Cohesion: 0.20
Nodes (13): card_json(), card_with_bleed(), cut_xs(), cut_ys(), draw_back(), draw_cut_marks(), faces_for(), get() (+5 more)

### Community 2 - "app.js"
Cohesion: 0.21
Nodes (12): alCambiarOpciones(), cargarCatalogo(), cargarImagen(), elegirArte(), jpegConSangrado(), limitar(), MALOS_SETS, MAZOS (+4 more)

### Community 3 - "Crea tu proxy"
Cohesion: 0.20
Nodes (9): Crea tu proxy, Créditos, Cómo elige la impresión, Formato del PDF (preset «Imprenta»), Opciones, Probarla en tu ordenador, Publicarla con GitHub Pages, Usar la web (+1 more)

### Community 4 - "pintar"
Cohesion: 0.33
Nodes (9): abrirGaleria(), caras(), conReversos(), elegida(), etiqueta(), hojas(), pintar(), pintarGaleria() (+1 more)

### Community 5 - "descargar_reversos.py"
Cohesion: 0.21
Nodes (6): info(), main(), pedir(), recortar(), main(), recortar()

### Community 6 - "buscar"
Cohesion: 0.33
Nodes (9): buscar(), impresionesDe(), leerLista(), masVersiones(), oracleDe(), ordenar(), progreso(), puntos() (+1 more)

### Community 7 - "dibujarReverso"
Cohesion: 0.36
Nodes (11): dibujarMarcoArte(), dibujarReverso(), generarPdf(), hueco(), marcasCorte(), mm(), montaje(), posReverso() (+3 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Not enough signal to generate questions. This usually means the corpus has no AMBIGUOUS edges, no bridge nodes, no INFERRED relationships, and all communities are tightly cohesive. Add more files or run with --mode deep to extract richer edges._