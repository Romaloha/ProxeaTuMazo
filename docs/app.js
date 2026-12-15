/* Crea tu proxy: lista -> Scryfall -> elegir impresiones -> PDF A4 3x3 listo para imprenta.
   Todo ocurre en el navegador; no hay servidor. */
'use strict';

const API = 'https://api.scryfall.com';
const CARD_W = 63, CARD_H = 88, COLS = 3, ROWS = 3;
const PAGE_W = 210, PAGE_H = 297;
const PT = 72 / 25.4;
const mm = v => v * PT;

const PRESETS = {
  soriano: { bleed: 2, gap: 4, marks: 'cortas' },
  juntas: { bleed: 0, gap: 0, marks: 'largas' },
};

const MALOS_SETS = ['sld', 'plst', 'tle', 'tmt', 'tmc', 'pio'];
const CABECERAS = /^(commander|commanders|comandante|comandantes|deck|mazo|main|mainboard|sideboard|maybeboard|considering|companion|compañero|tokens?|legends?|champions?|main ?deck|battlefields?|runes?|rune ?deck|leyendas?|campe[oó]n(es)?|runas|campos? de batalla)\s*:?\s*(\(\d+\))?$/i;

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
  if (c.digital || c.oversized) return false;   // las «sin texto» sí valen, pero puntúan bajo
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
  if (c.textless) s -= 40;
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
function leerLista(texto, juego = 'mtg') {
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
    } else if (juego === 'rb' && /^(?:\d+\s*x?\s+)?[a-z]{2,4}-\d{1,3}[a-z*]?(?:-\d+)?$/i.test(linea)) {
      // código de Riftbound: «2 OGN-251» o «OGN-251-298»
      const m = linea.match(/^(?:(\d+)\s*x?\s+)?([a-z]{2,4})-(\d{1,3})([a-z*]?)/i);
      const num = m[3].padStart(3, '0') + m[4].toLowerCase();
      e = { qty: m[1] ? parseInt(m[1], 10) : 1, nombre: `${m[2].toUpperCase()}-${num}`, prefSet: m[2].toLowerCase(), prefNum: num, lang: null, codigo: `${m[2]}-${num}`.toLowerCase() };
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
const LISTAS = {};   // lo que había en la otra pestaña (Magic / Riftbound) al cambiar

const limitar = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a));

function opciones() {
  const p = $('optPreset').value;
  let preset = PRESETS[p];
  if (p === 'personal') {
    const bleed = limitar(parseFloat($('optBleed').value), 0, 5);
    // que quepan 3 cartas a lo ancho dejando al menos 1 mm de margen
    const gapMax = Math.max(0, (PAGE_W - COLS * CARD_W - 2 * bleed - 2) / (COLS - 1));
    preset = { bleed, gap: limitar(parseFloat($('optGap').value), 0, gapMax), marks: $('optMarcas').value };
  }
  return {
    juego: juego(),
    quiereEs: $('optIdioma').value === 'es',
    preset,
    reverso: $('optReverso').value,
    dobleCara: $('optDobleCara').value,     // reverso | aparte | no
    volteo: $('optVolteo').value,           // largo | corto
    hojaNueva: $('optHojaNueva').checked,
  };
}

function pintarNotaCorte() {
  const { preset: p } = opciones();
  const notas = {
    soriano: 'Para imprenta con guillotina: cada carta lleva 2 mm de sangrado y hay 4 mm entre cartas, con marcas de corte en los márgenes. Pide corte a 63 × 88 mm.',
    juntas: 'Las cartas van pegadas, sin hueco entre ellas, y las líneas de corte cruzan el margen hasta el borde de la hoja: alinea la cizalla o la regla con cada línea y corta de lado a lado. Son 4 cortes a lo ancho y 4 a lo alto por hoja.',
    personal: `Personalizado: ${p.bleed} mm de sangrado y ${p.gap} mm entre cartas. Con hueco entre cartas hay que cortar dos veces cada separación.`,
  };
  $('notaCorte').textContent = notas[$('optPreset').value];
}

function progreso(id, frac, texto) {
  const box = $(id);
  box.hidden = false;
  box.querySelector('span').style.width = `${Math.round(frac * 100)}%`;
  box.querySelector('p').textContent = texto;
}

const NO_ENCONTRADA = 'No la encuentro';

/* ---------------- Riftbound (Riftcodex) ---------------- */
const juego = () => document.querySelector('input[name="juego"]:checked').value;   // mtg | rb
const RB_API = 'https://api.riftcodex.com';
const RB_PROMO = ['pr', 'opp', 'jdg'];
// El servidor de imágenes de Riot no permite CORS (sin él no se pueden meter en el PDF),
// así que las pedimos a través de wsrv.nl, un proxy de imágenes abierto que sí lo permite.
const rbImg = (url, ancho) => 'https://wsrv.nl/?url=' + encodeURIComponent(url.replace(/\?.*$/, '')) +
  (ancho ? `&w=${ancho}` : '&output=jpg&q=95');
const nombreBaseRb = n => n.replace(/(\s*\([^)]*\))+\s*$/, '');
// «Jinx, Loose Cannon», «Jinx - Loose Cannon» y «jinx loose cannon» dan la misma clave
const claveRb = s => norm(s).replace(/[^a-z0-9]+/g, ' ').trim();

function aCartaRb(x) {
  const md = x.metadata || {};
  const rid = (x.riftbound_id || '').toLowerCase();
  const base = nombreBaseRb(x.name);
  const paren = ((x.name.match(/\(([^)]*)\)\s*$/) || [])[1] || '').toLowerCase();
  return {
    rb: true, id: x.id, name: x.name, base, clave: claveRb(base), rid,
    set: (x.set?.set_id || '').toLowerCase(), set_name: x.set?.label || '',
    collector_number: rid.split('-')[1] || String(x.collector_number),
    lang: 'en', released_at: '', image_status: 'highres_scan',
    variante: md.signature ? 'firma' : md.overnumbered ? 'sobrenumerada' : md.alternate_art ? 'arte alternativo'
      : paren === 'metal' ? 'metálica' : paren === 'starter' ? 'mazo de inicio' : paren,
    horizontal: x.orientation === 'landscape',
    image_uris: { normal: rbImg(x.media.image_url, 320), png: rbImg(x.media.image_url) },
  };
}

let RB_CATALOGO = null;
async function catalogoRb(avance) {
  if (RB_CATALOGO) return RB_CATALOGO;
  const porId = new Map();
  for (let p = 1; ; p++) {
    const r = await fetch(`${RB_API}/cards?size=100&page=${p}&sort=collector_number`);
    if (!r.ok) throw new Error(`Riftcodex respondió ${r.status}. Prueba otra vez en un rato.`);
    const j = await r.json();
    for (const x of j.items) if (x.media?.image_url) porId.set(x.id, x);
    avance(p, j.pages);
    if (p >= j.pages) break;
  }
  return (RB_CATALOGO = [...porId.values()].map(aCartaRb));
}

function puntosRb(c, e) {
  let s = 0;
  if (e.codigo && c.rid.split('-').slice(0, 2).join('-') === e.codigo) s += 100;   // la que pidió con código
  if (e.prefSet && c.set === e.prefSet) s += 50;
  if (e.prefNum && c.collector_number === String(e.prefNum).toLowerCase().padStart(3, '0')) s += 5;
  if (RB_PROMO.includes(c.set)) s -= 30;
  if (c.variante === 'mazo de inicio') s -= 5;
  else if (c.variante === 'arte alternativo') s -= 20;
  else if (c.variante) s -= 25;   // firma, sobrenumerada, metálica…
  return s;
}

async function buscarRiftbound(entradas) {
  const cat = await catalogoRb((p, n) => progreso('progreso', 0.9 * p / n, `Descargando el catálogo de Riftbound (${p}/${n})…`));
  const grupos = new Map();
  for (const c of cat) {
    if (!grupos.has(c.clave)) grupos.set(c.clave, []);
    grupos.get(c.clave).push(c);
  }
  const claves = [...grupos.keys()];
  for (const e of entradas) {
    let grupo = null;
    if (e.codigo) {
      const c = cat.find(x => x.rid.split('-').slice(0, 2).join('-') === e.codigo);
      if (c) { grupo = grupos.get(c.clave); e.nombre = c.base; }
    }
    if (!grupo) {
      const k = claveRb(e.nombre);
      grupo = grupos.get(k);
      if (!grupo && k) {   // solo el título («Loose Cannon») o solo el principio del nombre
        const parecidas = claves.filter(x => x.endsWith(' ' + k) || x.startsWith(k + ' '));
        if (parecidas.length === 1) grupo = grupos.get(parecidas[0]);
      }
    }
    if (!grupo) { e.error = NO_ENCONTRADA; continue; }
    e.cands = grupo
      .map((c, i) => ({ c, s: puntosRb(c, e), i }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map(x => x.c);
    e.elegida = 0;
    e.todas = true;
  }
}

async function buscar() {
  const opt = opciones();
  MAZOS = leerLista($('lista').value, opt.juego);
  const entradas = MAZOS.flatMap(m => m.entradas);
  if (!entradas.length) { alert('Pega primero una lista de cartas.'); return; }
  $('btnBuscar').disabled = true;
  $('resultado').hidden = true; $('pdf').hidden = true; $('descarga').textContent = '';
  if (opt.juego === 'rb') {
    try {
      await buscarRiftbound(entradas);
      progreso('progreso', 1, `Listo: ${entradas.length} líneas procesadas.`);
      pintar();
    } catch (err) {
      progreso('progreso', 0, 'Error: ' + err.message);
    } finally {
      $('btnBuscar').disabled = false;
    }
    return;
  }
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
  if (c.rb) return `${c.set.toUpperCase()} #${c.collector_number} · ${c.set_name}` +
    (c.variante ? ' · ' + c.variante : '') + (c.horizontal ? ' · horizontal (se gira)' : '');
  const extra = [];
  if (c.image_status !== 'highres_scan') extra.push('baja resolución');
  if (c.border_color === 'borderless') extra.push('sin borde');
  if (c.full_art) extra.push('arte completo');
  if (c.textless) extra.push('sin texto');
  if (MALOS_SETS.includes(c.set) || c.promo) extra.push('promo/especial');
  return `${c.set.toUpperCase()} #${c.collector_number} · ${c.lang.toUpperCase()} · ${(c.released_at || '').slice(0, 4)} · ${c.set_name}${extra.length ? ' · ' + extra.join(', ') : ''}`;
}

const conReversos = (sheets, opt) => opt.reverso !== 'ninguno' || sheets.some(s => s.some(it => it.back));

function pintarResumen() {
  const opt = opciones();
  const sheets = hojas(opt);
  const n = sheets.reduce((k, s) => k + s.length, 0);
  const dfc = sheets.reduce((k, s) => k + s.filter(it => it.back).length, 0);
  const dobles = conReversos(sheets, opt);
  const paginas = dobles ? sheets.length * 2 : sheets.length;
  $('resumen').innerHTML =
    `<strong>${n}</strong> cartas para imprimir → <strong>${sheets.length}</strong> ${sheets.length === 1 ? 'hoja' : 'hojas'} A4 → <strong>${paginas}</strong> páginas en el PDF` +
    (dobles ? ' (impares = frentes, pares = reversos; imprime a doble cara)' : '') +
    (dfc ? `. ${dfc} de doble cara llevan su trasera en el reverso` : '') +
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
      const btnVer = document.createElement('button');
      btnVer.className = 'secundario versiones';
      div.innerHTML = `<div class="imgs"><img class="abre" loading="lazy" alt="" title="Ver todas las versiones"><span class="cant">${e.qty}×</span><span class="dfc" hidden>doble cara</span></div><div class="nombre"></div>`;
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
        sel.innerHTML = '';
        e.cands.forEach((cand, i) => {
          const o = document.createElement('option');
          o.value = i; o.textContent = etiqueta(cand);
          sel.appendChild(o);
        });
        sel.value = e.elegida;
        btnVer.textContent = `Ver ${e.cands.length} versiones`;
        pintarResumen();
      };
      sel.addEventListener('change', () => { e.elegida = +sel.value; actualizar(); });
      const abrir = () => abrirGaleria(e, actualizar);
      div.querySelector('img').addEventListener('click', abrir);
      btnVer.addEventListener('click', abrir);
      actualizar();
      div.append(sel, btnVer);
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

/* ---------------- galería de versiones ---------------- */
let galEntrada = null, galRefrescar = null;

const galFiltro = { estilo: null, idioma: null };

function abrirGaleria(e, refrescar) {
  galEntrada = e; galRefrescar = refrescar;
  galFiltro.estilo = null; galFiltro.idioma = null;
  $('galBuscar').value = '';
  pintarGaleria();
  $('galeria').showModal();
}

// Estilo de diseño de una impresión, para los filtros de la galería
function estilosDe(c) {
  if (c.rb) {
    if (c.variante) return [c.variante[0].toUpperCase() + c.variante.slice(1)];
    return [RB_PROMO.includes(c.set) ? 'Promo' : 'Normal'];
  }
  const t = [];
  const fe = c.frame_effects || [], pt = c.promo_types || [];
  if (c.set === 'sld') t.push('Secret Lair');
  else if (MALOS_SETS.includes(c.set) || c.set_type === 'promo' || c.promo) t.push('Promo / especial');
  if (c.border_color === 'borderless') t.push('Sin borde');
  if (c.full_art) t.push('Arte completo');
  if (c.textless) t.push('Sin texto');
  if (fe.includes('showcase')) t.push('Showcase');
  if (fe.includes('extendedart')) t.push('Arte extendido');
  if (['1993', '1997'].includes(c.frame)) t.push('Marco antiguo');
  if (c.frame === 'future') t.push('Marco futurista');
  if (fe.includes('etched') || pt.some(p => ['surgefoil', 'galaxyfoil', 'textured', 'doublerainbow'].includes(p))) t.push('Foil especial');
  if (!t.length) t.push('Normal');
  return t;
}

const textoDe = new WeakMap();
function textoBusqueda(c) {
  if (!textoDe.has(c)) textoDe.set(c, norm([
    c.set, c.set_name, c.artist, c.flavor_name, c.printed_name, c.lang, c.frame, c.variante,
    ...(c.frame_effects || []), ...(c.promo_types || []), ...estilosDe(c),
  ].filter(Boolean).join(' ')));
  return textoDe.get(c);
}

// «sld 2117», «sld #2117» o un enlace de Scryfall: una impresión concreta
function impresionPedida(q) {
  const u = q.match(/scryfall\.com\/card\/([a-z0-9]+)\/([^/\s?#]+)(?:\/([a-z]{2,3})\/[^/\s?#]+)?/i);
  if (u) return { set: u[1].toLowerCase(), num: decodeURIComponent(u[2]).toLowerCase(), lang: u[3] ? u[3].toLowerCase() : null };
  const m = q.trim().match(/^([a-z0-9]{2,6})\s+#?(\d+[a-z★]*)$/i);
  if (m && !/^\d+$/.test(m[1])) return { set: m[1].toLowerCase(), num: m[2].toLowerCase(), lang: null };
  return null;
}

const mismoNumero = (a, b) => String(a).toLowerCase().replace(/^0+/, '') === String(b).toLowerCase().replace(/^0+/, '');

function coincideBusqueda(c, q) {
  const pedida = impresionPedida(q);
  if (pedida) return c.set === pedida.set && mismoNumero(c.collector_number, pedida.num) && (!pedida.lang || c.lang === pedida.lang);
  return norm(q).split(/\s+/).filter(Boolean).every(t => {
    const n = t.replace(/^#/, '');
    if (/^\d+[a-z★]?$/.test(n)) {
      if (mismoNumero(c.collector_number, n)) return true;
      return !t.startsWith('#') && /^\d{4}$/.test(n) && (c.released_at || '').startsWith(n);   // un año
    }
    return textoBusqueda(c).includes(t);
  });
}

function chips(caja, valores, total, actual, alElegir) {
  caja.innerHTML = '';
  if (valores.size < 2 && actual === null) return;
  for (const [v, n] of [[null, total], ...valores]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (actual === v ? ' activo' : '');
    b.append(v === null ? 'Todas' : v);
    const s = document.createElement('small'); s.textContent = n;
    b.append(s);
    b.addEventListener('click', () => alElegir(v));
    caja.appendChild(b);
  }
}

async function anadirImpresion(pedida) {
  const e = galEntrada;
  const msg = $('galAnadirMsg');
  $('galAnadirBtn').disabled = true;
  msg.textContent = 'Buscando en Scryfall…';
  try {
    const langs = pedida.lang ? [pedida.lang] : (opciones().quiereEs ? ['es', null] : [null]);
    let c = null;
    for (const lang of langs) {
      c = await sf(`${API}/cards/${pedida.set}/${encodeURIComponent(pedida.num)}${lang ? '/' + lang : ''}`);
      if (c) break;
    }
    if (!c) { msg.textContent = `No existe ${pedida.set.toUpperCase()} #${pedida.num} en Scryfall.`; return; }
    if (e.base && oracleDe(c) !== oracleDe(e.base)) { msg.textContent = `${pedida.set.toUpperCase()} #${pedida.num} es «${c.name}», no esta carta.`; return; }
    if (!valida(c)) { msg.textContent = 'Esa impresión no tiene una imagen que se pueda imprimir.'; return; }
    let i = e.cands.findIndex(x => x.id === c.id);
    if (i < 0) { e.cands.push(c); i = e.cands.length - 1; }
    e.elegida = i;
    galRefrescar();
    $('galeria').close();
  } finally {
    $('galAnadirBtn').disabled = false;
  }
}

function pintarGaleria() {
  const e = galEntrada;
  const q = $('galBuscar').value.trim();
  // filtros: primero el texto, luego estilo e idioma (los contadores de cada grupo respetan los demás filtros)
  const porTexto = e.cands.map((c, i) => ({ c, i })).filter(({ c }) => !q || coincideBusqueda(c, q));
  const pasaEstilo = c => !galFiltro.estilo || estilosDe(c).includes(galFiltro.estilo);
  const pasaIdioma = c => !galFiltro.idioma || c.lang === galFiltro.idioma;
  const cuenta = (lista, clave) => {
    const m = new Map();
    for (const { c } of lista) for (const k of clave(c)) m.set(k, (m.get(k) || 0) + 1);
    return new Map([...m].sort((a, b) => b[1] - a[1]));
  };
  const conIdioma = porTexto.filter(x => pasaIdioma(x.c)), conEstilo = porTexto.filter(x => pasaEstilo(x.c));
  chips($('galEstilos'), cuenta(conIdioma, estilosDe), conIdioma.length, galFiltro.estilo,
    v => { galFiltro.estilo = v; pintarGaleria(); });
  chips($('galIdiomas'), cuenta(conEstilo, c => [c.lang.toUpperCase()]), conEstilo.length,
    galFiltro.idioma ? galFiltro.idioma.toUpperCase() : null,
    v => { galFiltro.idioma = v && v.toLowerCase(); pintarGaleria(); });
  const visibles = porTexto.filter(x => pasaEstilo(x.c) && pasaIdioma(x.c));

  const pedida = !e.cands[0]?.rb && impresionPedida(q);
  $('galAnadir').hidden = !(pedida && !visibles.length);
  if (pedida && !visibles.length) {
    $('galAnadirBtn').textContent = `Traer ${pedida.set.toUpperCase()} #${pedida.num} de Scryfall`;
    $('galAnadirBtn').onclick = () => anadirImpresion(pedida);
    $('galAnadirMsg').textContent = 'No está entre estas versiones (quizá por idioma o porque solo existe en baja resolución).';
  }

  $('galTitulo').textContent = visibles.length === e.cands.length
    ? `${e.nombre} · ${e.cands.length} versiones`
    : `${e.nombre} · ${visibles.length} de ${e.cands.length} versiones`;
  $('galNota').textContent = e.cands[0]?.rb
    ? 'Todas las versiones de Riftbound: normal, promos, arte alternativo, firma y sobrenumeradas. Todas en inglés.'
    : e.todas
    ?'Se muestran todas las versiones en papel. Las de texto naranja están en baja resolución y saldrán algo borrosas.'
    : 'Versiones en alta resolución en español o inglés. Pulsa el botón de abajo para ver también otros idiomas y las de baja resolución.';
  const rej = $('galRejilla');
  rej.innerHTML = '';
  if (!visibles.length) {
    const p = document.createElement('p');
    p.className = 'gal-vacia';
    p.textContent = 'Ninguna versión coincide con la búsqueda.';
    rej.appendChild(p);
  }
  visibles.forEach(({ c, i }) => {
    const b = document.createElement('button');
    b.className = 'gal-item' + (i === e.elegida ? ' sel' : '') + (c.image_status !== 'highres_scan' ? ' baja' : '');
    const img = document.createElement('img');
    img.loading = 'lazy'; img.alt = ''; img.src = caras(c)[0].normal;
    const s = document.createElement('span');
    s.textContent = etiqueta(c) + (caras(c).length > 1 ? ' · doble cara' : '');
    b.append(img, s);
    b.addEventListener('click', () => { e.elegida = i; galRefrescar(); $('galeria').close(); });
    rej.appendChild(b);
  });
  $('galMas').hidden = !!e.todas;
  $('galMas').disabled = false;
  $('galMas').textContent = 'Buscar más versiones (todos los idiomas y baja resolución)';
}

async function masVersiones() {
  const e = galEntrada;
  $('galMas').disabled = true;
  $('galMas').textContent = 'Buscando…';
  try {
    const todas = await todasLasPaginas(`oracleid:${oracleDe(e.base)} game:paper`, 8);
    const ya = new Set(e.cands.map(c => c.id));
    const quiereEs = opciones().quiereEs;
    const nuevas = todas
      .filter(c => valida(c) && !ya.has(c.id))
      .map((c, i) => ({ c, s: (c.image_status === 'highres_scan' ? 1000 : 0) + puntos(c, e, quiereEs), i }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map(x => x.c);
    e.cands.push(...nuevas);
    e.todas = true;
    galRefrescar();
    pintarGaleria();
  } catch (err) {
    $('galMas').disabled = false;
    $('galMas').textContent = 'Error: ' + err.message + ' (pulsa para reintentar)';
  }
}

/* ---------------- reverso propio ---------------- */
let REVERSO_PROPIO = null;   // dataURL 745 × 1040

function cargarReversoPropio(file) {
  if (!file) { REVERSO_PROPIO = null; $('reversoPreview').hidden = true; return; }
  const url = URL.createObjectURL(file);
  const im = new Image();
  im.onload = () => {
    // recorte tipo «cover» a la proporción de la carta
    const W = 745, H = 1040;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const esc = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const w = im.naturalWidth * esc, h = im.naturalHeight * esc;
    cv.getContext('2d').drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    REVERSO_PROPIO = cv.toDataURL('image/jpeg', 0.92);
    $('reversoPreview').src = REVERSO_PROPIO;
    $('reversoPreview').hidden = false;
    URL.revokeObjectURL(url);
  };
  im.onerror = () => alert('No se pudo leer esa imagen.');
  im.src = url;
}

/* ---------------- reversos de arte en dominio público ---------------- */
let CATALOGO = null;
let REVERSO_ARTE = null;     // entrada del catálogo elegida

async function cargarCatalogo() {
  if (CATALOGO) return;
  try {
    CATALOGO = await (await fetch('reversos/catalogo.json')).json();
  } catch (err) {
    CATALOGO = [];
    $('revCredito').textContent = 'No se pudo cargar la galería de reversos.';
    return;
  }
  const rej = $('revRejilla');
  rej.innerHTML = '';
  for (const obra of CATALOGO) {
    const b = document.createElement('button');
    b.className = 'rev-item';
    b.title = `${obra.titulo} · ${obra.autor} (${obra.anio})`;
    const img = document.createElement('img');
    img.src = `reversos/${obra.id}_mini.jpg`; img.alt = obra.titulo; img.loading = 'lazy';
    b.appendChild(img);
    b.addEventListener('click', () => elegirArte(obra));
    rej.appendChild(b);
  }
  if (CATALOGO.length && !REVERSO_ARTE) elegirArte(CATALOGO[0]);
}

function elegirArte(obra) {
  REVERSO_ARTE = obra;
  // los diseños propios ya traen su marco; el arte clásico queda mejor con él
  $('optMarcoArte').checked = !obra.id.startsWith('propio-');
  [...$('revRejilla').children].forEach((b, i) => b.classList.toggle('sel', CATALOGO[i] === obra));
  const c = $('revCredito');
  c.textContent = `«${obra.titulo}», ${obra.autor} (${obra.anio}). ${obra.licencia}.`;
  if (obra.fuente) {
    c.append(' Fuente: ');
    const a = document.createElement('a');
    a.href = obra.fuente; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Wikimedia Commons';
    c.appendChild(a);
  }
}

// Borde negro de 3 mm (más el sangrado) y marco dorado encima de un reverso de imagen.
function dibujarMarcoArte(page, m, col, row) {
  const { rgb } = PDFLib;
  const { x, y } = hueco(m, col, row);
  const b = m.bleed, borde = 3, negro = rgb(0, 0, 0);
  const bandas = [
    [x - b, y - b, CARD_W + 2 * b, borde + b],                 // arriba
    [x - b, y + CARD_H - borde, CARD_W + 2 * b, borde + b],    // abajo
    [x - b, y + borde, borde + b, CARD_H - 2 * borde],         // izquierda
    [x + CARD_W - borde, y + borde, borde + b, CARD_H - 2 * borde], // derecha
  ];
  for (const [bx, by, bw, bh] of bandas) page.drawRectangle({ ...rectPdf(bx, by, bw, bh), color: negro });
  const oro = rgb(0.72, 0.6, 0.36);
  const ins = 3.8;
  page.drawSvgPath(rectRedondo(mm(CARD_W - 2 * ins), mm(CARD_H - 2 * ins), mm(2.5)), {
    x: mm(x + ins), y: mm(PAGE_H - y - ins), borderColor: oro, borderWidth: 1.1,
  });
  const ins2 = 5;
  page.drawSvgPath(rectRedondo(mm(CARD_W - 2 * ins2), mm(CARD_H - 2 * ins2), mm(1.8)), {
    x: mm(x + ins2), y: mm(PAGE_H - y - ins2), borderColor: oro, borderWidth: 0.35,
  });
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

// girar180: para el volteo por el borde corto, la trasera va cabeza abajo respecto a la hoja
async function jpegConSangrado(url, bleedMm, girar180 = false) {
  let im = await cargarImagen(url);
  let w = im.naturalWidth, h = im.naturalHeight;
  if (w > h) {   // carta horizontal (campos de batalla de Riftbound, batallas de Magic): se gira 90°
    const r = document.createElement('canvas');
    r.width = h; r.height = w;
    const rg = r.getContext('2d');
    rg.translate(h, 0); rg.rotate(Math.PI / 2);
    rg.drawImage(im, 0, 0);
    im = r; [w, h] = [h, w];
  }
  const b = Math.round(bleedMm * w / CARD_W);
  const cv = document.createElement('canvas');
  cv.width = w + 2 * b; cv.height = h + 2 * b;
  const g = cv.getContext('2d');
  if (girar180) { g.translate(cv.width, cv.height); g.rotate(Math.PI); }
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
  // Hasta dónde llegan: las largas sin sangrado tocan la carta; si hay sangrado se quedan 0,5 mm antes.
  const largas = m.marks === 'largas';
  const sep = largas ? (m.bleed > 0 ? 0.5 : 0) : 1;
  const top = m.y0 - m.bleed - sep, left = m.x0 - m.bleed - sep;
  const ini = largas ? 0 : 1;                // las largas salen del mismo borde de la hoja
  const linea = (x1, y1, x2, y2) => page.drawLine({
    start: { x: mm(x1), y: mm(PAGE_H - y1) }, end: { x: mm(x2), y: mm(PAGE_H - y2) },
    thickness: largas ? 0.4 : 0.3, color: negro,
  });
  for (const x of new Set(xs.map(v => +v.toFixed(3)))) {
    if (top > ini + 0.5) { linea(x, ini, x, top); linea(x, PAGE_H - top, x, PAGE_H - ini); }
  }
  for (const y of new Set(ys.map(v => +v.toFixed(3)))) {
    if (left > ini + 0.5) { linea(ini, y, left, y); linea(PAGE_W - left, y, PAGE_W - ini, y); }
  }
}

function rectRedondo(w, h, r) {
  return `M ${r} 0 H ${w - r} A ${r} ${r} 0 0 1 ${w} ${r} V ${h - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H ${r} A ${r} ${r} 0 0 1 0 ${h - r} V ${r} A ${r} ${r} 0 0 1 ${r} 0 Z`;
}

// Texto centrado en (cx, cy) en mm de la carta; girar = cabeza abajo (volteo por el borde corto).
function textoCentrado(page, texto, cx, cy, size, fuente, color, girar) {
  const { degrees } = PDFLib;
  const w = fuente.widthOfTextAtSize(texto, size);
  const h = size * 0.35;
  const px = mm(cx), py = mm(PAGE_H - cy);
  if (girar) page.drawText(texto, { x: px + w / 2, y: py + h, size, font: fuente, color, rotate: degrees(180) });
  else page.drawText(texto, { x: px - w / 2, y: py - h, size, font: fuente, color });
}

function dibujarReverso(page, m, col, row, estilo, extra = {}) {
  const { rgb } = PDFLib;
  const { x, y } = hueco(m, col, row);
  page.drawRectangle({ ...rectPdf(x - m.bleed, y - m.bleed, CARD_W + 2 * m.bleed, CARD_H + 2 * m.bleed), color: rgb(0, 0, 0) });
  if (estilo !== 'marco' && estilo !== 'proxy') return;
  const oro = rgb(0.62, 0.53, 0.33);
  const ins = 4, ins2 = 5.5;
  page.drawSvgPath(rectRedondo(mm(CARD_W - 2 * ins), mm(CARD_H - 2 * ins), mm(3)), {
    x: mm(x + ins), y: mm(PAGE_H - y - ins), color: rgb(0.07, 0.07, 0.08), borderColor: oro, borderWidth: 0.8,
  });
  page.drawSvgPath(rectRedondo(mm(CARD_W - 2 * ins2), mm(CARD_H - 2 * ins2), mm(2.2)), {
    x: mm(x + ins2), y: mm(PAGE_H - y - ins2), borderColor: oro, borderWidth: 0.3,
  });
  if (estilo === 'proxy') {
    const cx = x + CARD_W / 2, cy = y + CARD_H / 2, s = extra.girar ? -1 : 1;
    textoCentrado(page, 'PROXY', cx, cy - 4 * s, 26, extra.fuente, oro, extra.girar);
    textoCentrado(page, 'PLAYTEST CARD', cx, cy + 5 * s, 7, extra.fuente, oro, extra.girar);
    textoCentrado(page, 'NOT FOR SALE', cx, cy + 30 * s, 8, extra.fuente, oro, extra.girar);
    page.drawSvgPath(rectRedondo(mm(30), mm(6), mm(1.2)), {
      x: mm(cx - 15), y: mm(PAGE_H - (cy + 30 * s - 3)), borderColor: oro, borderWidth: 0.5,
    });
    return;
  }
  for (const [s, bw] of [[9, 0.9], [6, 0.4]]) {
    const S = mm(s), cx = mm(CARD_W / 2), cy = mm(CARD_H / 2);
    page.drawSvgPath(`M ${cx} ${cy - S} L ${cx + S * 0.7} ${cy} L ${cx} ${cy + S} L ${cx - S * 0.7} ${cy} Z`, {
      x: mm(x), y: mm(PAGE_H - y), borderColor: oro, borderWidth: bw,
    });
  }
}

// Cada hueco de la hoja: { front: url, back: url | null }.
// back solo se rellena con la trasera de las cartas de doble cara en el modo «reverso».
function hojas(opt) {
  const grupos = MAZOS.map(m => {
    const items = [];
    for (const e of m.entradas) {
      if (e.error || !e.cands.length) continue;
      const cs = caras(elegida(e));
      for (let i = 0; i < e.qty; i++) {
        if (cs.length > 1 && opt.dobleCara === 'reverso') {
          items.push({ front: cs[0].png, back: cs[1].png });
        } else {
          items.push({ front: cs[0].png, back: null });
          if (opt.dobleCara === 'aparte') for (const extra of cs.slice(1)) items.push({ front: extra.png, back: null });
        }
      }
    }
    return items;
  });
  const listas = opt.hojaNueva ? grupos : [grupos.flat()];
  const out = [];
  for (const items of listas) for (let i = 0; i < items.length; i += 9) out.push(items.slice(i, i + 9));
  return out;
}

// Dónde cae en la página de reversos la carta del hueco i del frente.
function posReverso(i, volteo) {
  const col = i % COLS, row = Math.floor(i / COLS);
  return volteo === 'corto' ? { col, row: ROWS - 1 - row } : { col: COLS - 1 - col, row };
}

async function generarPdf() {
  const opt = opciones();
  const m = montaje(opt.preset);
  const { PDFDocument } = PDFLib;
  const sheets = hojas(opt);
  if (!sheets.length) { alert('No hay cartas para imprimir.'); return; }
  if (opt.reverso === 'imagen' && !REVERSO_PROPIO) { alert('Elige primero la imagen del reverso.'); return; }
  if (opt.reverso === 'galeria' && !REVERSO_ARTE) { alert('Elige primero una obra para el reverso.'); return; }
  const marcoArte = $('optMarcoArte').checked;
  const girar = opt.volteo === 'corto';
  // imágenes a preparar: frentes normales; traseras y reverso propio giradas si toca
  const tareas = new Map();
  const clave = (url, rot) => (rot ? 'r:' : 'n:') + url;
  for (const s of sheets) for (const it of s) {
    tareas.set(clave(it.front, false), [it.front, false]);
    if (it.back) tareas.set(clave(it.back, girar), [it.back, girar]);
  }
  if (opt.reverso === 'imagen') tareas.set('propio', [REVERSO_PROPIO, girar]);
  if (opt.reverso === 'galeria') tareas.set('propio', [`reversos/${REVERSO_ARTE.id}.jpg`, girar]);
  $('btnPdf').disabled = true;
  $('descarga').textContent = '';
  try {
    const doc = await PDFDocument.create();
    doc.setTitle('Crea tu proxy');
    const fuente = await doc.embedFont(PDFLib.StandardFonts.TimesRomanBold);
    const imgs = new Map();
    let n = 0;
    for (const [k, [url, rot]] of tareas) {
      progreso('progresoPdf', n / tareas.size, `Preparando imágenes… (${++n}/${tareas.size})`);
      imgs.set(k, await doc.embedJpg(await jpegConSangrado(url, m.bleed, rot)));
    }
    const dibujar = (page, img, col, row) => {
      const { x, y } = hueco(m, col, row);
      page.drawImage(img, rectPdf(x - m.bleed, y - m.bleed, CARD_W + 2 * m.bleed, CARD_H + 2 * m.bleed));
    };
    const marcas = m.marks !== 'ninguna';
    const dobles = conReversos(sheets, opt);
    sheets.forEach((sheet, s) => {
      progreso('progresoPdf', 1, `Montando hoja ${s + 1}/${sheets.length}…`);
      const front = doc.addPage([mm(PAGE_W), mm(PAGE_H)]);
      sheet.forEach((it, i) => dibujar(front, imgs.get(clave(it.front, false)), i % COLS, Math.floor(i / COLS)));
      if (marcas) marcasCorte(front, m);
      if (!dobles) return;
      // Página de reversos con el mismo montaje. Al imprimir a doble cara la hoja se voltea,
      // así que cada reverso va en la posición espejada (ver posReverso).
      const back = doc.addPage([mm(PAGE_W), mm(PAGE_H)]);
      sheet.forEach((it, i) => {
        const { col, row } = posReverso(i, opt.volteo);
        if (it.back) dibujar(back, imgs.get(clave(it.back, girar)), col, row);
        else if (opt.reverso === 'imagen' || opt.reverso === 'galeria') {
          dibujar(back, imgs.get('propio'), col, row);
          if (marcoArte) dibujarMarcoArte(back, m, col, row);
        }
        else if (opt.reverso !== 'ninguno') dibujarReverso(back, m, col, row, opt.reverso, { fuente, girar });
      });
      if (marcas) marcasCorte(back, m);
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
$('galCerrar').addEventListener('click', () => $('galeria').close());
$('galMas').addEventListener('click', masVersiones);
$('galBuscar').addEventListener('input', () => { if (galEntrada) pintarGaleria(); });
$('optReversoImg').addEventListener('change', ev => cargarReversoPropio(ev.target.files[0]));

const PH_MTG = $('lista').placeholder;
const PH_RB = '# Mi mazo de Riftbound\n1 Jinx, Loose Cannon\n1 Jinx - Rebel\n3 Get Excited!\n1 OGN-251\n6 Fury Rune';

function alCambiarOpciones() {
  const rb = juego() === 'rb';
  $('idiomaLbl').hidden = rb;
  $('dobleCaraLbl').hidden = rb;   // Riftbound no tiene cartas de doble cara
  $('ayudaRb').hidden = !rb;
  $('ayudaMtg').hidden = rb;
  $('lista').placeholder = rb ? PH_RB : PH_MTG;
  $('subtitulo').textContent = rb
    ? 'Pega tu lista de Riftbound y te preparo un PDF listo para imprimir: A4, 9 cartas por hoja y en alta resolución. Las cartas salen en inglés: Riftbound no se publica en español.'
    : 'Pega tu lista de Magic (en español o en inglés) y te preparo un PDF listo para imprimir: A4, 9 cartas por hoja y en alta resolución.';
  document.title = rb ? 'Crea tu proxy · Riftbound' : 'Crea tu proxy · Magic';
  const hash = rb ? '#riftbound' : '';
  if (location.hash !== hash) history.replaceState(null, '', location.pathname + location.search + hash);
  $('personal').hidden = $('optPreset').value !== 'personal';
  const rev = $('optReverso').value;
  $('reversoPropio').hidden = rev !== 'imagen';
  $('reversoGaleria').hidden = rev !== 'galeria';
  $('marcoArteLbl').hidden = rev !== 'imagen' && rev !== 'galeria';
  if (rev === 'galeria') cargarCatalogo();
  pintarNotaCorte();
  if (!$('resultado').hidden) pintarResumen();
}
for (const id of ['optPreset', 'optReverso', 'optDobleCara', 'optVolteo', 'optHojaNueva', 'optBleed', 'optGap', 'optMarcas']) {
  $(id).addEventListener('change', alCambiarOpciones);
}
document.querySelectorAll('input[name="juego"]').forEach(r => r.addEventListener('change', () => {
  // cada pestaña tiene su propia lista y sus resultados
  const otro = juego() === 'rb' ? 'mtg' : 'rb';
  LISTAS[otro] = { texto: $('lista').value, mazos: MAZOS, visible: !$('resultado').hidden };
  const guardada = LISTAS[juego()] || { texto: '', mazos: [], visible: false };
  $('lista').value = guardada.texto;
  MAZOS = guardada.mazos;
  $('progreso').hidden = true; $('descarga').textContent = '';
  if (guardada.visible) pintar(); else { $('resultado').hidden = true; $('pdf').hidden = true; }
  alCambiarOpciones();
}));
if (/riftbound/i.test(location.hash)) document.querySelector('input[name="juego"][value="rb"]').checked = true;
alCambiarOpciones();
alCambiarOpciones();
