# Graph Report - Crea_tu_proxy  (2026-12-15)

## Corpus Check
- 8 files · ~13,279 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 114 nodes · 242 edges · 10 communities (9 shown, 1 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5db81d2a`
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
- opciones
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `buscar()` - 14 edges
2. `generarPdf()` - 14 edges
3. `main()` - 10 edges
4. `opciones()` - 8 edges
5. `mm()` - 7 edges
6. `sf()` - 7 edges
7. `pintar()` - 7 edges
8. `masVersiones()` - 7 edges
9. `dibujarReverso()` - 7 edges
10. `Crea tu proxy` - 7 edges

## Surprising Connections (you probably didn't know these)
- `buscar()` --calls--> `sf()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 6_
- `buscar()` --calls--> `norm()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 6_
- `nivelCoincidencia()` --calls--> `norm()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 0_
- `valida()` --calls--> `caras()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 6 → community 4_
- `buscar()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 8 → community 6_

## Import Cycles
- None detected.

## Communities (10 total, 1 thin omitted)

### Community 0 - "sf"
Cohesion: 0.28
Nodes (9): buscarOracle(), coleccion(), esLenta(), mejorCoincidencia(), nivelCoincidencia(), qs(), sf(), sleep() (+1 more)

### Community 1 - "generar_pdf.py"
Cohesion: 0.20
Nodes (13): card_json(), card_with_bleed(), cut_xs(), cut_ys(), draw_back(), draw_cut_marks(), faces_for(), get() (+5 more)

### Community 2 - "app.js"
Cohesion: 0.18
Nodes (15): aCartaRb(), buscarRiftbound(), catalogoRb(), claveRb(), LISTAS, MALOS_SETS, MAZOS, nombreBaseRb() (+7 more)

### Community 3 - "Crea tu proxy"
Cohesion: 0.18
Nodes (10): Crea tu proxy, Créditos, Cómo elige la impresión, Formato del PDF (preset «Imprenta»), Opciones, Probarla en tu ordenador, Publicarla con GitHub Pages, Riftbound (League of Legends) (+2 more)

### Community 4 - "pintar"
Cohesion: 0.43
Nodes (7): abrirGaleria(), caras(), elegida(), etiqueta(), hojas(), pintar(), pintarGaleria()

### Community 5 - "descargar_reversos.py"
Cohesion: 0.21
Nodes (6): info(), main(), pedir(), recortar(), main(), recortar()

### Community 6 - "buscar"
Cohesion: 0.39
Nodes (8): buscar(), impresionesDe(), leerLista(), masVersiones(), oracleDe(), ordenar(), puntos(), valida()

### Community 7 - "dibujarReverso"
Cohesion: 0.28
Nodes (13): cargarImagen(), dibujarMarcoArte(), dibujarReverso(), generarPdf(), hueco(), jpegConSangrado(), marcasCorte(), mm() (+5 more)

### Community 8 - "opciones"
Cohesion: 0.28
Nodes (9): alCambiarOpciones(), cargarCatalogo(), conReversos(), elegirArte(), juego(), limitar(), opciones(), pintarNotaCorte() (+1 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Not enough signal to generate questions. This usually means the corpus has no AMBIGUOUS edges, no bridge nodes, no INFERRED relationships, and all communities are tightly cohesive. Add more files or run with --mode deep to extract richer edges._