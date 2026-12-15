# Graph Report - Crea_tu_proxy  (2026-12-15)

## Corpus Check
- 8 files · ~11,893 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 104 nodes · 220 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `95e8f516`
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
- masVersiones
- coleccion
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `generarPdf()` - 14 edges
2. `buscar()` - 13 edges
3. `main()` - 10 edges
4. `mm()` - 7 edges
5. `sf()` - 7 edges
6. `opciones()` - 7 edges
7. `pintar()` - 7 edges
8. `masVersiones()` - 7 edges
9. `dibujarReverso()` - 7 edges
10. `Crea tu proxy` - 7 edges

## Surprising Connections (you probably didn't know these)
- `buscar()` --calls--> `sf()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 6_
- `coleccion()` --calls--> `sf()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 9_
- `buscar()` --calls--> `norm()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 9 → community 6_
- `masVersiones()` --calls--> `oracleDe()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 6 → community 8_
- `masVersiones()` --calls--> `todasLasPaginas()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 8_

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "sf"
Cohesion: 0.33
Nodes (7): buscarOracle(), esLenta(), mejorCoincidencia(), qs(), sf(), sleep(), todasLasPaginas()

### Community 1 - "generar_pdf.py"
Cohesion: 0.20
Nodes (13): card_json(), card_with_bleed(), cut_xs(), cut_ys(), draw_back(), draw_cut_marks(), faces_for(), get() (+5 more)

### Community 2 - "app.js"
Cohesion: 0.24
Nodes (10): alCambiarOpciones(), cargarCatalogo(), elegirArte(), limitar(), MALOS_SETS, MAZOS, opciones(), pintarNotaCorte() (+2 more)

### Community 3 - "Crea tu proxy"
Cohesion: 0.18
Nodes (10): Crea tu proxy, Créditos, Cómo elige la impresión, Formato del PDF (preset «Imprenta»), Grafo del código (graphify), Opciones, Probarla en tu ordenador, Publicarla con GitHub Pages (+2 more)

### Community 4 - "pintar"
Cohesion: 0.33
Nodes (9): abrirGaleria(), caras(), conReversos(), elegida(), etiqueta(), hojas(), pintar(), pintarGaleria() (+1 more)

### Community 5 - "descargar_reversos.py"
Cohesion: 0.21
Nodes (6): info(), main(), pedir(), recortar(), main(), recortar()

### Community 6 - "buscar"
Cohesion: 0.50
Nodes (5): buscar(), impresionesDe(), leerLista(), oracleDe(), progreso()

### Community 7 - "dibujarReverso"
Cohesion: 0.28
Nodes (13): cargarImagen(), dibujarMarcoArte(), dibujarReverso(), generarPdf(), hueco(), jpegConSangrado(), marcasCorte(), mm() (+5 more)

### Community 8 - "masVersiones"
Cohesion: 0.67
Nodes (4): masVersiones(), ordenar(), puntos(), valida()

### Community 9 - "coleccion"
Cohesion: 0.67
Nodes (3): coleccion(), nivelCoincidencia(), norm()

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Not enough signal to generate questions. This usually means the corpus has no AMBIGUOUS edges, no bridge nodes, no INFERRED relationships, and all communities are tightly cohesive. Add more files or run with --mode deep to extract richer edges._