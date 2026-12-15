# Graph Report - Crea_tu_proxy  (2026-12-15)

## Corpus Check
- 5 files · ~8,947 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 88 nodes · 178 edges · 13 communities (11 shown, 2 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `890627ec`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- sf
- generar_pdf.py
- app.js
- Crea tu proxy
- pintar
- card_json
- main
- dibujarReverso
- opciones
- draw_cut_marks
- CLAUDE.md
- buscar
- masVersiones

## God Nodes (most connected - your core abstractions)
1. `buscar()` - 13 edges
2. `generarPdf()` - 13 edges
3. `main()` - 10 edges
4. `Crea tu proxy` - 7 edges
5. `masVersiones()` - 7 edges
6. `sf()` - 7 edges
7. `opciones()` - 7 edges
8. `pintar()` - 7 edges
9. `pintarResumen()` - 6 edges
10. `draw_back()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `buscar()` --calls--> `buscarOracle()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 11 → community 0_
- `buscar()` --calls--> `coleccion()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 11 → community 2_
- `buscar()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 11 → community 8_
- `buscar()` --calls--> `ordenar()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 11 → community 12_
- `buscar()` --calls--> `pintar()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 11 → community 4_

## Import Cycles
- None detected.

## Communities (13 total, 2 thin omitted)

### Community 0 - "sf"
Cohesion: 0.40
Nodes (6): buscarOracle(), esLenta(), qs(), sf(), sleep(), todasLasPaginas()

### Community 2 - "app.js"
Cohesion: 0.27
Nodes (8): coleccion(), MALOS_SETS, MAZOS, mejorCoincidencia(), nivelCoincidencia(), norm(), PRESETS, ultima

### Community 3 - "Crea tu proxy"
Cohesion: 0.18
Nodes (10): Crea tu proxy, Créditos, Cómo elige la impresión, Formato del PDF (preset «Imprenta»), Grafo del código (graphify), Opciones, Probarla en tu ordenador, Publicarla con GitHub Pages (+2 more)

### Community 4 - "pintar"
Cohesion: 0.60
Nodes (5): abrirGaleria(), caras(), etiqueta(), pintar(), pintarGaleria()

### Community 5 - "card_json"
Cohesion: 0.29
Nodes (4): card_json(), faces_for(), get(), png()

### Community 6 - "main"
Cohesion: 0.67
Nodes (4): draw_back(), main(), mm(), slot_rect()

### Community 7 - "dibujarReverso"
Cohesion: 0.27
Nodes (11): cargarImagen(), dibujarReverso(), generarPdf(), hueco(), jpegConSangrado(), marcasCorte(), mm(), montaje() (+3 more)

### Community 8 - "opciones"
Cohesion: 0.29
Nodes (8): alCambiarOpciones(), conReversos(), elegida(), hojas(), limitar(), opciones(), pintarNotaCorte(), pintarResumen()

### Community 9 - "draw_cut_marks"
Cohesion: 0.67
Nodes (3): cut_xs(), cut_ys(), draw_cut_marks()

### Community 11 - "buscar"
Cohesion: 0.50
Nodes (5): buscar(), impresionesDe(), leerLista(), oracleDe(), progreso()

### Community 12 - "masVersiones"
Cohesion: 0.67
Nodes (4): masVersiones(), ordenar(), puntos(), valida()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `buscar()` connect `buscar` to `sf`, `app.js`, `pintar`, `opciones`, `masVersiones`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Why does `generarPdf()` connect `dibujarReverso` to `opciones`, `app.js`, `buscar`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._