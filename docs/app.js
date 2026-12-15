/* Crea tu proxy: lista -> Scryfall -> elegir impresiones -> PDF A4 3x3 listo para imprenta.
   Todo ocurre en el navegador; no hay servidor. */
'use strict';

const API = 'https://api.scryfall.com';
const CARD_W = 63, CARD_H = 88, COLS = 3, ROWS = 3;
const PAGE_W = 210, PAGE_H = 297;
const PT = 72 / 25.4;
const mm = v => v * PT;

const PRESETS = {
  soriano: { bleed: 2, gap: 4, marks: true },
  casa: { bleed: 0, gap: 0, marks: true },
};

const MALOS_SETS = ['sld', 'plst', 'tle', 'tmt', 'tmc', 'pio'];
const CABECERAS = /^(commander|commanders|comandante|comandantes|deck|mazo|main|mainboard|sideboard|maybeboard|considering|companion|compañero|tokens?)\s*:?\s*(\(\d+\))?$/i;

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- Scryfall ---------------- */
// Límites de Scryfall: search/named/random/collection 2 por segundo; el resto 10 por segundo.
// Si se superan responde 429 (sin cabeceras CORS, así que fetch falla) y bloquea 30 s.
const ultima = { lenta: 0, rapida: 0 };
let alFrenar = null;
const esLenta = url => /\/cards\/(search|named|random|collection)/.test(url);

async function sf(url, init = {}) {
  const tipo = esLenta(url) ? 'lenta' : 'rapida';
  const hueco = tipo === 'lenta' ? 550 : 120;
  for (let intento = 0; intento < 4; intento++) {
    const espera = ultima[tipo] + hueco - Date.now();
    if (espera > 0) await sleep(espera);
    ultima[tipo] = Date.now();
    let r = null;
    try {
      r = await fetch(url, { ...init, headers: { Accept: 'application/json', ...(init.headers || {}) } });
    } catch (err) {
      r = null;
    }
    if (!r || r.status === 429) {
      if (alFrenar) alFrenar();
      await sleep(31000);
      continue;
    }
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Scryfall respondió ${r.status}`);
    return r.json();
  }
  throw new Error('Scryfall no responde; inténtalo de nuevo en unos minutos.');
}

const qs = obj => new URLSearchParams(obj).toString();

const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// De varios resultados, el que mejor coincide con el nombre escrito:
// nombre completo > primera cara > cualquier cara > el primero.
function nivelCoincidencia(c, nombre) {
  const n = norm(nombre);
  const completos = [c.name, c.printed_name, c.flavor_name].map(norm);
  if (completos.includes(n)) return 3;
  const faces = (c.card_faces || []).map(f => [norm(f.name), norm(f.printed_name), norm(f.flavor_name)]);
  if (faces.length && faces[0].includes(n)) return 2;
  if (faces.some(f => f.includes(n))) return 1;
  return 0;
}

function mejorCoincidencia(cartas, nombre) {
  return cartas
    .map((c, i) => ({ c, k: nivelCoincidencia(c, nombre), i }))
    .sort((a, b) => b.k - a.k || a.i - b.i)[0].c;
}

async function buscarOracle(nombre) {
  const limpio = nombre.replace(/"/g, '');
  // 1) nombre exacto en cualquier idioma (sirve para español e inglés)
  let r = await sf(`${API}/cards/search?${qs({ q: `!"${limpio}"`, include_multilingual: 'true' })}`);
  if (r && r.data && r.data.length) return mejorCoincidencia(r.data, limpio);
  // 2) aproximado en inglés
  let c = await sf(`${API}/cards/named?${qs({ fuzzy: limpio })}`);
  if (c && c.object === 'card') return c;
  // 3) búsqueda suelta (por ejemplo, español sin tildes)
  r = await sf(`${API}/cards/search?${qs({ q: limpio, include_multilingual: 'true' })}`);
  if (r && r.data && r.data.length) return mejorCoincidencia(r.data, limpio);
  return null;
}

const oracleDe = c => c.oracle_id || (c.card_faces && c.card_faces[0].oracle_id);

async function todasLasPaginas(q, maxPag) {
  let url = `${API}/cards/search?${qs({
    q, include_multilingual: 'true', unique: 'prints', order: 'released', dir: 'desc',
  })}`;
  const out = [];
  for (let pag = 0; url && pag < maxPag; pag++) {
    const r = await sf(url);
    if (!r) break;
    out.push(...r.data);
    url = r.has_more ? r.next_page : null;
  }
  return out;
}

// Todas las impresiones de muchas cartas a la vez: 20 cartas por búsqueda.
// bases: Map oracle_id -> carta. Devuelve Map oracle_id -> [impresiones].
async function impresionesDe(bases, quiereEs, avance) {
  const lang = quiereEs ? '(lang:es or lang:en)' : 'lang:en';
  const porOracle = new Map([...bases.keys()].map(k => [k, []]));
  const meter = cartas => {
    for (const c of cartas) {
      const k = oracleDe(c);
      if (porOracle.has(k)) porOracle.get(k).push(c);
    }
  };
  const basicas = [], resto = [];
  for (const [oid, c] of bases) (/\bBasic\b/.test(c.type_line || '') ? basicas : resto).push(oid);
  const grupos = [];
  for (let i = 0; i < resto.length; i += 20) grupos.push({ ids: resto.slice(i, i + 20), max: 15 });
  for (const oid of basicas) grupos.push({ ids: [oid], max: 2 });   // las básicas tienen cientos: bastan las recientes
  const consulta = (ids, extra) => `(${ids.map(id => `oracleid:${id}`).join(' or ')}) ${extra} game:paper ${lang}`;

  for (let i = 0; i < grupos.length; i++) {
    avance(i, grupos.length);
    meter(await todasLasPaginas(consulta(grupos[i].ids, 'is:hires'), grupos[i].max));
  }
  // Cartas sin ninguna imagen en alta resolución: segunda pasada sin ese filtro.
  const sinAlta = [...porOracle].filter(([, v]) => !v.length).map(([k]) => k);
  for (let i = 0; i < sinAlta.length; i += 20) {
    meter(await todasLasPaginas(consulta(sinAlta.slice(i, i + 20), ''), 4));
  }
  return porOracle;
}

// Resuelve muchos nombres o set+número a la vez (75 por petición).
async function coleccion(peticiones) {
  const out = new Array(peticiones.length).fill(null);
  for (let i = 0; i < peticiones.length; i += 75) {
    const trozo = peticiones.slice(i, i + 75);
    const r = await sf(`${API}/cards/collection`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifiers: trozo.map(p => p.ident) }),
    });
    const data = (r && r.data) || [];
    trozo.forEach((p, k) => {
      const id = p.ident;
      out[i + k] = data.find(c => id.set
        ? c.set === id.set && c.collector_number === id.collector_number && nivelCoincidencia(c, p.nombre) > 0
        : nivelCoincidencia(c, id.name) > 0) || null;
    });
  }
  return out;
}

/* ---------------- elección de impresión ---------------- */
function valida(c) {
  const pt = c.promo_types || [];
  if (['placeholder', 'missing'].includes(c.image_status)) return false;
  if (pt.includes('serialized')) return false;
  if (['token', 'memorabilia', 'funny'].includes(c.set_type)) return false;
  if (['art_series', 'reversible_card', 'token', 'double_faced_token', 'emblem'].includes(c.layout)) return false;
  if (c.textless || c.digital || c.oversized) return false;
  return !!caras(c).length;
}

function puntos(c, e, quiereEs) {
  let s = 0;
  if (quiereEs && c.lang === 'es') s += 100;
  if (e.prefSet && c.set === e.prefSet) s += 50;
  if (e.prefSet && e.prefNum && c.set === e.prefSet && c.collector_number === e.prefNum) s += 5;
  if (MALOS_SETS.includes(c.set) || c.set_type === 'promo') s -= 60;
  if (c.promo) s -= 30;
  if (c.border_color === 'borderless') s -= 25;
  if ((c.frame_effects || []).some(f => ['showcase', 'extendedart', 'inverted'].includes(f))) s -= 15;
  if (c.full_art) s -= 20;
  if ((c.promo_types || []).some(p => ['surgefoil', 'galaxyfoil', 'textured', 'doublerainbow', 'poster'].includes(p))) s -= 10;
  if (['future', '1993', '1997'].includes(c.frame)) s -= 10;
  if ((c.promo_types || []).some(p => ['prerelease', 'datestamped'].includes(p))) s -= 5;   // sello con fecha
  return s;
}

function caras(c) {
  if (c.image_uris) return [c.image_uris];
  if (c.card_faces && c.card_faces.every(f => f.image_uris)) return c.card_faces.map(f => f.image_uris);
  return [];
}

function ordenar(cands, e, quiereEs) {
  const validas = cands.filter(valida);
  const altas = validas.filter(c => c.image_status === 'highres_scan');
  const lista = altas.length ? altas : validas;   // si no hay alta resolución, la mejor baja
  return lista
    .map((c, i) => ({ c, s: puntos(c, e, quiereEs), i }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(x => x.c);
}

/* ---------------- lectura de la lista ---------------- */
function leerLista(texto) {
  const mazos = [];
  let actual = null;
  const nuevo = nombre => { actual = { nombre, entradas: [] }; mazos.push(actual); };
  for (let linea of texto.split(/\r?\n/)) {
    linea = linea.trim();
    if (!linea || linea.startsWith('//')) continue;
    if (linea.startsWith('#')) { nuevo(linea.replace(/^#+\s*/, '') || 'Mazo'); continue; }
    if (CABECERAS.test(linea)) continue;
    if (!actual) nuevo('Mazo');

    let e;
    if (linea.includes('|')) {
      const p = linea.split('|').map(s => s.trim());
      let i = 0;
      const qty = /^\d+$/.test(p[0]) ? parseInt(p[i++], 10) : 1;
      e = { qty, nombre: p[i], prefSet: (p[i + 1] || '').toLowerCase() || null, prefNum: p[i + 2] || null, lang: (p[i + 3] || '').toLowerCase() || null };
    } else {
      const m = linea.match(/^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+\(([A-Za-z0-9]{2,6})\)(?:\s+(\S+))?)?(?:\s+\*[A-Za-z]+\*)*\s*$/);
      if (!m) continue;
      e = { qty: m[1] ? parseInt(m[1], 10) : 1, nombre: m[2], prefSet: m[3] ? m[3].toLowerCase() : null, prefNum: m[4] || null, lang: null };
    }
    e.nombre = e.nombre.split(/\s+\/\/?\s+/)[0].trim();
    e.exacta = !!(e.prefSet && e.prefNum && e.lang);
    e.cands = []; e.elegida = 0; e.error = null;
    actual.entradas.push(e);
  }
  return mazos.filter(m => m.entradas.length);
}

/* ---------------- estado y búsqueda ---------------- */
let MAZOS = [];

function opciones() {
  return {
    quiereEs: $('optIdioma').value === 'es',
    preset: PRESETS[$('optPreset').value],
    reverso: $('optReverso').value,
    hojaNueva: $('optHojaNueva').checked,
    dobleCara: $('optDobleCara').checked,
  };
}

function progreso(id, frac, texto) {
  const box = $(id);
  box.hidden = false;
  box.querySelector('span').style.width = `${Math.round(frac * 100)}%`;
  box.querySelector('p').textContent = texto;
}

const NO_ENCONTRADA = 'No la encuentro en Scryfall';

async function buscar() {
  const opt = opciones();
  MAZOS = leerLista($('lista').value);
  const entradas = MAZOS.flatMap(m => m.entradas);
  if (!entradas.length) { alert('Pega primero una lista de cartas.'); return; }
  $('btnBuscar').disabled = true;
  $('resultado').hidden = true; $('pdf').hidden = true; $('descarga').textContent = '';
  let fase = '';
  alFrenar = () => progreso('progreso', 0.5, `${fase} Scryfall nos ha pedido ir más despacio: espero 30 segundos y sigo…`);
  try {
    // 1) Impresiones exactas (set | número | idioma)
    fase = 'Buscando impresiones exactas…';
    for (const e of entradas.filter(x => x.exacta)) {
      progreso('progreso', 0.05, fase);
      e.base = await sf(`${API}/cards/${e.prefSet}/${encodeURIComponent(e.prefNum)}/${e.lang}`);
      if (!e.base) e.aviso = `No existe ${e.prefSet.toUpperCase()} #${e.prefNum} en «${e.lang}»; elegí otra impresión.`;
    }

    // 2) El resto, por lotes (nombre en inglés o set+número)
    fase = 'Identificando cartas…';
    progreso('progreso', 0.1, fase);
    const pendientes = entradas.filter(e => !e.base);
    const peticiones = [];
    const porClave = new Map();
    for (const e of pendientes) {
      const ident = e.prefSet && e.prefNum
        ? { set: e.prefSet, collector_number: e.prefNum }
        : { name: e.nombre };
      const clave = JSON.stringify(ident) + '|' + norm(e.nombre);
      e.clave = clave;
      if (!porClave.has(clave)) { porClave.set(clave, peticiones.length); peticiones.push({ ident, nombre: e.nombre }); }
    }
    const encontradas = await coleccion(peticiones);

    // 3) Lo que no salió (nombres en español, set/número que no cuadra…) carta a carta
    const porNombre = new Map();
    const sueltas = pendientes.filter(e => !encontradas[porClave.get(e.clave)]);
    let k = 0;
    for (const e of sueltas) {
      const n = norm(e.nombre);
      fase = `Buscando «${e.nombre}» (${++k}/${sueltas.length})…`;
      progreso('progreso', 0.15 + 0.25 * k / sueltas.length, fase);
      if (!porNombre.has(n)) porNombre.set(n, await buscarOracle(e.nombre));
    }
    for (const e of pendientes) e.base = encontradas[porClave.get(e.clave)] || porNombre.get(norm(e.nombre)) || null;

    // 4) Todas las impresiones de todas las cartas, por lotes
    const bases = new Map();
    for (const e of entradas) if (e.base) bases.set(oracleDe(e.base), e.base);
    const prints = await impresionesDe(bases, opt.quiereEs, (i, n) => {
      fase = `Buscando ediciones (${i + 1}/${n})…`;
      progreso('progreso', 0.4 + 0.6 * i / n, fase);
    });

    // 5) Elegir la mejor de cada una
    for (const e of entradas) {
      if (!e.base) { e.error = NO_ENCONTRADA; continue; }
      let cands = ordenar(prints.get(oracleDe(e.base)) || [], e, opt.quiereEs);
      if (e.exacta && valida(e.base)) cands = [e.base, ...cands.filter(c => c.id !== e.base.id)];
      if (!cands.length && valida(e.base)) cands = [e.base];
      if (!cands.length) { e.error = 'No hay ninguna imagen utilizable'; continue; }
      e.cands = cands;
      e.elegida = 0;
    }
    progreso('progreso', 1, `Listo: ${entradas.length} líneas procesadas.`);
    pintar();
  } catch (err) {
    progreso('progreso', 0, 'Error: ' + err.message);
  } finally {
    alFrenar = null;
    $('btnBuscar').disabled = false;
  }
}

/* ---------------- interfaz ---------------- */
const elegida = e => e.cands[e.elegida];

function etiqueta(c) {
  const extra = [];
  if (c.image_status !== 'highres_scan') extra.push('baja resolución');
  if (c.border_color === 'borderless') extra.push('sin borde');
  if (c.full_art) extra.push('arte completo');
  if (MALOS_SETS.includes(c.set) || c.promo) extra.push('promo/especial');
  return `${c.set.toUpperCase()} #${c.collector_number} · ${c.lang.toUpperCase()} · ${(c.released_at || '').slice(0, 4)} · ${c.set_name}${extra.length ? ' · ' + extra.join(', ') : ''}`;
}

function cartasImpresas(opt) {
  let n = 0, hojas = 0;
  const porMazo = MAZOS.map(m => {
    let k = 0;
    for (const e of m.entradas) {
      if (e.error) continue;
      k += e.qty * (opt.dobleCara ? caras(elegida(e)).length : 1);
    }
    return k;
  });
  for (const k of porMazo) n += k;
  hojas = opt.hojaNueva ? porMazo.reduce((h, k) => h + Math.ceil(k / 9), 0) : Math.ceil(n / 9);
  return { n, hojas };
}

function pintarResumen() {
  const opt = opciones();
  const { n, hojas } = cartasImpresas(opt);
  const paginas = opt.reverso === 'ninguno' ? hojas : hojas * 2;
  $('resumen').innerHTML =
    `<strong>${n}</strong> cartas para imprimir → <strong>${hojas}</strong> hojas A4 → <strong>${paginas}</strong> páginas en el PDF` +
    (opt.reverso === 'ninguno' ? '' : ' (impares = frentes, pares = reversos)') +
    `. En la imprenta pide <strong>${paginas}</strong> páginas totales y 9 cartas por hoja.`;
}

function pintar() {
  const rej = $('rejilla');
  rej.innerHTML = '';
  const avisos = [];
  for (const m of MAZOS) {
    const t = document.createElement('h3');
    t.className = 'mazo-titulo';
    t.textContent = `${m.nombre} · ${m.entradas.reduce((n, e) => n + e.qty, 0)} cartas`;
    rej.appendChild(t);
    for (const e of m.entradas) {
      const div = document.createElement('div');
      div.className = 'carta';
      if (e.error) {
        div.classList.add('error');
        div.innerHTML = `<div class="imgs"><img alt=""></div><div class="nombre"></div>`;
        div.querySelector('.nombre').textContent = `${e.qty} × ${e.nombre}: ${e.error}`;
        avisos.push(['err', e.error === NO_ENCONTRADA
          ? `No encontrada: «${e.nombre}». Revisa cómo está escrito.`
          : `${e.nombre}: ${e.error}`]);
        rej.appendChild(div);
        continue;
      }
      if (e.aviso) avisos.push(['warn', `${e.nombre}: ${e.aviso}`]);
      const sel = document.createElement('select');
      e.cands.forEach((c, i) => {
        const o = document.createElement('option');
        o.value = i; o.textContent = etiqueta(c);
        sel.appendChild(o);
      });
      sel.value = e.elegida;
      div.innerHTML = `<div class="imgs"><img loading="lazy" alt=""><span class="cant">${e.qty}×</span><span class="dfc" hidden>doble cara</span></div><div class="nombre"></div>`;
      const actualizar = () => {
        const c = elegida(e);
        const cs = caras(c);
        div.querySelector('img').src = cs[0].normal;
        div.querySelector('img').alt = c.name;
        div.querySelector('.dfc').hidden = cs.length < 2;
        const visible = c.printed_name || c.flavor_name || c.name;
        div.querySelector('.nombre').innerHTML = '';
        div.querySelector('.nombre').append(visible);
        if (visible !== c.name) {
          const s = document.createElement('small'); s.textContent = c.name;
          div.querySelector('.nombre').append(s);
        }
        div.classList.toggle('lowres', c.image_status !== 'highres_scan');
      };
      sel.addEventListener('change', () => { e.elegida = +sel.value; actualizar(); pintarResumen(); });
      actualizar();
      div.appendChild(sel);
      if (elegida(e).image_status !== 'highres_scan') avisos.push(['warn', `${e.nombre}: solo existe en baja resolución (se verá algo borrosa).`]);
      rej.appendChild(div);
    }
  }
  $('avisos').innerHTML = '';
  for (const [tipo, txt] of avisos) {
    const d = document.createElement('div');
    d.className = `aviso ${tipo}`; d.textContent = txt;
    $('avisos').appendChild(d);
  }
  pintarResumen();
  $('resultado').hidden = false;
  $('pdf').hidden = false;
}

/* ---------------- PDF ---------------- */
function cargarImagen(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('No se pudo descargar ' + url));
    im.src = url;
  });
}

async function jpegConSangrado(url, bleedMm) {
  const im = await cargarImagen(url);
  const w = im.naturalWidth, h = im.naturalHeight;
  const b = Math.round(bleedMm * w / CARD_W);
  const cv = document.createElement('canvas');
  cv.width = w + 2 * b; cv.height = h + 2 * b;
  const g = cv.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, cv.width, cv.height);          // esquinas redondeadas -> negro
  if (b) {                                         // sangrado: se estira el borde de la carta
    g.imageSmoothingEnabled = false;
    g.drawImage(im, 0, 0, 1, h, 0, b, b, h);
    g.drawImage(im, w - 1, 0, 1, h, w + b, b, b, h);
    g.drawImage(im, 0, 0, w, 1, b, 0, w, b);
    g.drawImage(im, 0, h - 1, w, 1, b, h + b, w, b);
  }
  g.drawImage(im, b, b);
  const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

function montaje(preset) {
  const usedW = COLS * CARD_W + (COLS - 1) * preset.gap;
  const usedH = ROWS * CARD_H + (ROWS - 1) * preset.gap;
  return { x0: (PAGE_W - usedW) / 2, y0: (PAGE_H - usedH) / 2, ...preset };
}

// rectángulo en mm (origen arriba a la izquierda) -> coordenadas pdf-lib
function rectPdf(x, y, w, h) {
  return { x: mm(x), y: mm(PAGE_H - y - h), width: mm(w), height: mm(h) };
}

function hueco(m, col, row) {
  return { x: m.x0 + col * (CARD_W + m.gap), y: m.y0 + row * (CARD_H + m.gap) };
}

function marcasCorte(page, m) {
  const { rgb } = PDFLib;
  const negro = rgb(0, 0, 0);
  const xs = [], ys = [];
  for (let i = 0; i < COLS; i++) { const x = m.x0 + i * (CARD_W + m.gap); xs.push(x, x + CARD_W); }
  for (let i = 0; i < ROWS; i++) { const y = m.y0 + i * (CARD_H + m.gap); ys.push(y, y + CARD_H); }
  const top = m.y0 - m.bleed - 1, left = m.x0 - m.bleed - 1;
  const linea = (x1, y1, x2, y2) => page.drawLine({
    start: { x: mm(x1), y: mm(PAGE_H - y1) }, end: { x: mm(x2), y: mm(PAGE_H - y2) }, thickness: 0.3, color: negro,
  });
  for (const x of new Set(xs)) {
    if (top > 1.5) { linea(x, 1, x, top); linea(x, PAGE_H - top, x, PAGE_H - 1); }
  }
  for (const y of new Set(ys)) {
    if (left > 1) { linea(0.5, y, left, y); linea(PAGE_W - left, y, PAGE_W - 0.5, y); }
  }
}

function rectRedondo(w, h, r) {
  return `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
}

function dibujarReverso(page, m, col, row, estilo) {
  const { rgb } = PDFLib;
  const { x, y } = hueco(m, col, row);
  page.drawRectangle({ ...rectPdf(x - m.bleed, y - m.bleed, CARD_W + 2 * m.bleed, CARD_H + 2 * m.bleed), color: rgb(0, 0, 0) });
  if (estilo !== 'marco') return;
  const oro = rgb(0.62, 0.53, 0.33);
  const ins = 4, ins2 = 5.5;
  page.drawSvgPath(rectRedondo(mm(CARD_W - 2 * ins), mm(CARD_H - 2 * ins), mm(3)), {
    x: mm(x + ins), y: mm(PAGE_H - y - ins), color: rgb(0.07, 0.07, 0.08), borderColor: oro, borderWidth: 0.8,
  });
  page.drawSvgPath(rectRedondo(mm(CARD_W - 2 * ins2), mm(CARD_H - 2 * ins2), mm(2.2)), {
    x: mm(x + ins2), y: mm(PAGE_H - y - ins2), borderColor: oro, borderWidth: 0.3,
  });
  for (const [s, bw] of [[9, 0.9], [6, 0.4]]) {
    const S = mm(s), cx = mm(CARD_W / 2), cy = mm(CARD_H / 2);
    page.drawSvgPath(`M ${cx} ${cy - S} L ${cx + S * 0.7} ${cy} L ${cx} ${cy + S} L ${cx - S * 0.7} ${cy} Z`, {
      x: mm(x), y: mm(PAGE_H - y), borderColor: oro, borderWidth: bw,
    });
  }
}

function hojas(opt) {
  const grupos = MAZOS.map(m => {
    const urls = [];
    for (const e of m.entradas) {
      if (e.error) continue;
      const cs = caras(elegida(e));
      for (let i = 0; i < e.qty; i++) {
        urls.push(cs[0].png);
        if (opt.dobleCara) for (const extra of cs.slice(1)) urls.push(extra.png);
      }
    }
    return urls;
  });
  const listas = opt.hojaNueva ? grupos : [grupos.flat()];
  const out = [];
  for (const urls of listas) for (let i = 0; i < urls.length; i += 9) out.push(urls.slice(i, i + 9));
  return out;
}

async function generarPdf() {
  const opt = opciones();
  const m = montaje(opt.preset);
  const { PDFDocument } = PDFLib;
  const sheets = hojas(opt);
  const unicas = [...new Set(sheets.flat())];
  if (!unicas.length) { alert('No hay cartas para imprimir.'); return; }
  $('btnPdf').disabled = true;
  $('descarga').textContent = '';
  try {
    const doc = await PDFDocument.create();
    doc.setTitle('Crea tu proxy');
    const imgs = new Map();
    for (let i = 0; i < unicas.length; i++) {
      progreso('progresoPdf', i / unicas.length, `Preparando imágenes… (${i + 1}/${unicas.length})`);
      imgs.set(unicas[i], await doc.embedJpg(await jpegConSangrado(unicas[i], m.bleed)));
    }
    sheets.forEach((sheet, s) => {
      progreso('progresoPdf', 1, `Montando hoja ${s + 1}/${sheets.length}…`);
      const front = doc.addPage([mm(PAGE_W), mm(PAGE_H)]);
      sheet.forEach((url, i) => {
        const { x, y } = hueco(m, i % COLS, Math.floor(i / COLS));
        front.drawImage(imgs.get(url), rectPdf(x - m.bleed, y - m.bleed, CARD_W + 2 * m.bleed, CARD_H + 2 * m.bleed));
      });
      if (m.marks) marcasCorte(front, m);
      if (opt.reverso !== 'ninguno') {
        const back = doc.addPage([mm(PAGE_W), mm(PAGE_H)]);
        // dúplex por el borde largo: la columna izquierda del frente cae a la derecha
        sheet.forEach((_, i) => dibujarReverso(back, m, COLS - 1 - (i % COLS), Math.floor(i / COLS), opt.reverso));
        if (m.marks) marcasCorte(back, m);
      }
    });
    progreso('progresoPdf', 1, 'Guardando PDF…');
    const bytes = await doc.save();
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'Crea_tu_proxy.pdf';
    a.textContent = `Descargar Crea_tu_proxy.pdf (${(bytes.length / 1e6).toFixed(1)} MB, ${doc.getPageCount()} páginas)`;
    $('descarga').innerHTML = '';
    $('descarga').appendChild(a);
    progreso('progresoPdf', 1, 'PDF listo.');
    a.click();
    window.ultimoPdf = { bytes: bytes.length, paginas: doc.getPageCount() };
  } catch (err) {
    progreso('progresoPdf', 0, 'Error: ' + err.message);
  } finally {
    $('btnPdf').disabled = false;
  }
}

$('btnBuscar').addEventListener('click', buscar);
$('btnPdf').addEventListener('click', generarPdf);
for (const id of ['optReverso', 'optHojaNueva', 'optDobleCara']) {
  $(id).addEventListener('change', () => { if (!$('resultado').hidden) pintarResumen(); });
}
