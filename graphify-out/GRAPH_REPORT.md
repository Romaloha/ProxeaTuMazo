# Graph Report - Crea_tu_proxy  (2026-12-15)

## Corpus Check
- 7 files · ~10,670 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 99 nodes · 210 edges · 9 communities (7 shown, 2 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7e42c4eb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- buscar
- generar_pdf.py
- app.js
- Crea tu proxy
- pintar
- descargar_reversos.py
- jpegConSangrado
- dibujarReverso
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
- `valida()` --calls--> `caras()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 4_
- `buscar()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 0_
- `generarPdf()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 7_
- `pintarResumen()` --calls--> `opciones()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 2 → community 4_
- `generarPdf()` --calls--> `progreso()`  [EXTRACTED]
  docs/app.js → docs/app.js  _Bridges community 0 → community 7_

## Import Cycles
- None detected.

## Communities (9 total, 2 thin omitted)

### Community 0 - "buscar"
Cohesion: 0.17
Nodes (19): buscar(), buscarOracle(), coleccion(), esLenta(), impresionesDe(), leerLista(), masVersiones(), mejorCoincidencia() (+11 more)

### Community 1 - "generar_pdf.py"
Cohesion: 0.21
Nodes (13): card_json(), card_with_bleed(), cut_xs(), cut_ys(), draw_back(), draw_cut_marks(), faces_for(), get() (+5 more)

### Community 2 - "app.js"
Cohesion: 0.18
Nodes (13): alCambiarOpciones(), cargarCatalogo(), conReversos(), elegirArte(), limitar(), MALOS_SETS, MAZOS, montaje() (+5 more)

### Community 3 - "Crea tu proxy"
Cohesion: 0.18
Nodes (10): Crea tu proxy, Créditos, Cómo elige la impresión, Formato del PDF (preset «Imprenta»), Grafo del código (graphify), Opciones, Probarla en tu ordenador, Publicarla con GitHub Pages (+2 more)

### Community 4 - "pintar"
Cohesion: 0.39
Nodes (8): abrirGaleria(), caras(), elegida(), etiqueta(), hojas(), pintar(), pintarGaleria(), pintarResumen()

### Community 5 - "descargar_reversos.py"
Cohesion: 0.24
Nodes (4): info(), main(), pedir(), recortar()

### Community 7 - "dibujarReverso"
Cohesion: 0.50
Nodes (9): dibujarMarcoArte(), dibujarReverso(), generarPdf(), hueco(), marcasCorte(), mm(), rectPdf(), rectRedondo() (+1 more)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `generarPdf()` connect `dibujarReverso` to `buscar`, `app.js`, `pintar`, `jpegConSangrado`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._