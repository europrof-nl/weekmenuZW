/**
 * WEEKMENU – web app (Apps Script + Google Sheets)
 *
 * Pestañas que usa (se crean solas si no existen):
 *   Instellingen – configuración de la app (JSON en A2). Se edita desde la app: ⚙ Beheer ▸ Instellingen
 *   Menu         – lo que se escribe a mano en cada casilla (Datum, Rij, Vak, Waarde, Bron, Tijd)
 *   Rotatie      – el menú rotativo de N semanas (Week, Dag, Rij, Vak, Waarde)
 *   Gerechten    – biblioteca de platos (Naam, Categorie, Tags, Notitie, Actief)
 *   Diëten       – dietas con su periodo (Naam, Wat, Vermijd, Van, Tot, WM, BM, Ontbijt)
 *   Kalender     – actividades (Begindatum, Begintijd, Einddatum, Eindtijd, Activiteit, Org., Huis)
 *   Log          – registro de todos los cambios
 *
 * Cómo se calcula cada casilla:  Rotatie (según la semana del ciclo)  →  encima, lo escrito a mano (Menu).
 * Si lo escrito a mano es igual a la rotación, no se guarda nada extra.
 */

const SH = { CFG: 'Instellingen', MENU: 'Menu', ROT: 'Rotatie', GER: 'Gerechten', DIEET: 'Diëten', KAL: 'Kalender', LOG: 'Log' };
const KOPPEN = {
  'Instellingen': ['Config (JSON) — se edita desde la app: ⚙ Beheer ▸ Instellingen'],
  'Menu': ['Datum', 'Rij', 'Vak', 'Waarde', 'Bron', 'Tijd'],
  'Rotatie': ['Week', 'Dag', 'Rij', 'Vak', 'Waarde'],
  'Gerechten': ['Naam', 'Categorie', 'Tags', 'Notitie', 'Actief'],
  'Diëten': ['Naam', 'Wat is het dieet?', 'Vermijd', 'Van', 'Tot', 'WM', 'BM', 'Ontbijt'],
  'Kalender': ['Begindatum', 'Begintijd', 'Einddatum', 'Eindtijd', 'Activiteit', 'Org.', 'Huis'],
  'Log': ['Tijd', 'Actie', 'Wat', 'Oud', 'Nieuw'],
};
const TEKSTKOL = { 'Menu': [1, 2, 3], 'Rotatie': [1, 2, 3, 4], 'Diëten': [4, 5], 'Kalender': [1, 2, 3, 4] };
const DAGEN_KORT = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];

/* ───────────── Configuración por defecto (todo se puede cambiar en la app) ───────────── */

function R_(id, label, sectie, soort, o) {
  o = o || {};
  return { id: id, label: label, sectie: sectie, soort: soort, categorie: o.cat || '', huis: o.huis || '',
           aantal: o.n || 1, pagina: o.p || 1, zicht: true, imp: o.imp || label };
}

const STANDAARD = {
  titel: 'Weekmenu',
  pin: '1234',
  huizen: ['ZW', 'EP'],
  categorieen: ['Soep', 'Eiwit', 'Groenten', 'Koolhydraat', 'Saus', 'Europrof', 'Dessert', 'Extra', 'Salade'],
  paginas: ['Warme maaltijd', 'Keukenbord'],
  herhaalDagen: 14,                     // aviso si un plato se repite dentro de estos días
  rotatie: { weken: 6, start: '' },     // menú rotativo: nº de semanas y lunes de la semana 1
  kalenderId: '',                       // opcional: leer el Kalender de otra hoja (p. ej. la de la Planning)
  kalenderTab: 'Kalender',              // pestaña de la otra hoja (si no existe: la primera)
  kalenderHuis: 'ZW',                   // actividades sin columna "Huis" → esta casa ('*' = todas)
  vakanties: false,                     // vacaciones escolares (sin Org.) en la fila de actividades
  negeer: ['nvt', 'idem', 'zie boven', 'rest van de week', '?'],   // textos que no son platos (no van a la biblioteca)
  secties: [
    { id: 'alg',  naam: 'Algemeen',       tijd: '',                     kleur: '#efe7ea', maaltijd: '' },
    { id: 'wm',   naam: 'Warme maaltijd', tijd: 'EP 12:15 · ZW 13:30',  kleur: '#f3dfe5', maaltijd: 'wm' },
    { id: 'prod', naam: 'Productie',      tijd: '8:45 – 12:15',         kleur: '#e9e1ec', maaltijd: '' },
    { id: 'des',  naam: 'Dessert',        tijd: 'EP 12:15 · ZW 13:30',  kleur: '#f4e9db', maaltijd: 'wm' },
    { id: 'bm',   naam: 'Broodmaaltijd',  tijd: 'BM 18:30',             kleur: '#dfe9f3', maaltijd: 'bm' },
  ],
  rijen: [
    R_('act_zw', 'Activiteit ZW', 'alg', 'activiteit', { huis: 'ZW', imp: 'activiteit zw' }),
    R_('act_ep', 'Activiteit EP', 'alg', 'activiteit', { huis: 'EP', imp: 'activiteit ep' }),
    R_('pers', 'Pers. in keuken', 'alg', 'tekst', { imp: 'pers. in keuken' }),
    R_('soep', 'Soep / voorgerecht', 'wm', 'gerecht', { cat: 'Soep', imp: 'soep/ voorgerecht|soep' }),
    R_('dec_soep', 'Decoratie soep', 'wm', 'tekst', { imp: 'decoratie soep' }),
    R_('eiwit', 'Eiwit', 'wm', 'gerecht', { cat: 'Eiwit', imp: 'eiwit|eiwit/vlees' }),
    R_('groenten', 'Groenten', 'wm', 'gerecht', { cat: 'Groenten', n: 2, imp: 'groenten 2 soorten|groenten|groenten 1e soort' }),
    R_('kh', 'Koolhydraat', 'wm', 'gerecht', { cat: 'Koolhydraat', imp: 'koolhydaat|koolhydraat|koolhydraten' }),
    R_('saus', 'Saus', 'wm', 'gerecht', { cat: 'Saus', imp: 'saus' }),
    R_('dec', 'Decoratie', 'wm', 'tekst', { imp: 'decoratie' }),
    R_('ep1', 'Europrof 1e gerecht', 'wm', 'gerecht', { cat: 'Europrof', imp: 'europrof 1e gerecht|europrof' }),
    R_('ep2', 'Europrof 2e gerecht', 'wm', 'gerecht', { cat: 'Europrof', imp: 'europrof 2e gerecht' }),
    R_('dieet1', 'Diëten', 'wm', 'dieet', { imp: 'dieten' }),
    R_('prod', 'Produceren', 'prod', 'tekst', { n: 2, p: 2, imp: 'produceren' }),
    R_('vw_zw', 'Vooruit werken ZW', 'prod', 'tekst', { n: 2, p: 2, imp: 'vooruit werken zw|vooruitwerken zw' }),
    R_('vw_ep', 'Vooruit werken EP', 'prod', 'tekst', { n: 2, p: 2, imp: 'vooruit werken ep|vooruitwerken ep' }),
    R_('des_zw', 'Dessert ZW', 'des', 'gerecht', { cat: 'Dessert', p: 2, imp: 'dessert zw' }),
    R_('dec_des', 'Decoratie dessert', 'des', 'tekst', { p: 2, imp: 'decoratie dessert' }),
    R_('des_ep', 'Europrof dessert', 'des', 'gerecht', { cat: 'Dessert', p: 2, imp: 'europrof dessert' }),
    R_('extra_zw', 'Extra ZW', 'bm', 'gerecht', { cat: 'Extra', p: 2, imp: 'extra zw' }),
    R_('instr', '18:00 shift instructies', 'bm', 'tekst', { p: 2, imp: '18:00 shift instructies' }),
    R_('ingr', 'Ingrediënten decoratie', 'bm', 'tekst', { p: 2, imp: 'ingredienten voor decoratie op schaal|ingredienten voor decoratie op lunchbord' }),
    R_('sal_zw', 'Salade ZW', 'bm', 'gerecht', { cat: 'Salade', p: 2, imp: 'salade zw' }),
    R_('extra_ep', 'Extra EP', 'bm', 'gerecht', { cat: 'Extra', p: 2, imp: 'extra ep|europrof extra' }),
    R_('sal_ep', 'Salade EP', 'bm', 'gerecht', { cat: 'Salade', p: 2, imp: 'salade ep|europrof salade' }),
    R_('dieet2', 'Diëten', 'bm', 'dieet', { p: 2, imp: 'dieten' }),
  ],
};

// Nombres en español (la app los usa cuando se elige ES; se pueden cambiar en Instellingen)
const ES_RIJ = { act_zw: 'Actividad ZW', act_ep: 'Actividad EP', pers: 'Personal en cocina', soep: 'Sopa / entrante', dec_soep: 'Decoración sopa',
  eiwit: 'Proteína', groenten: 'Verduras', kh: 'Carbohidrato', saus: 'Salsa', dec: 'Decoración', ep1: 'Europrof 1er plato', ep2: 'Europrof 2º plato',
  dieet1: 'Dietas', prod: 'Producir', vw_zw: 'Adelantar trabajo ZW', vw_ep: 'Adelantar trabajo EP', des_zw: 'Postre ZW', dec_des: 'Decoración postre',
  des_ep: 'Postre Europrof', extra_zw: 'Extra ZW', instr: 'Instrucciones turno 18:00', ingr: 'Ingredientes decoración', sal_zw: 'Ensalada ZW',
  extra_ep: 'Extra EP', sal_ep: 'Ensalada EP', dieet2: 'Dietas' };
const ES_SEC = { alg: 'General', wm: 'Comida caliente', prod: 'Producción', des: 'Postre', bm: 'Cena (pan)' };
STANDAARD.rijen.forEach(r => r.label_es = ES_RIJ[r.id] || '');
STANDAARD.secties.forEach(x => x.naam_es = ES_SEC[x.id] || '');
STANDAARD.titelEs = 'Weekmenu';
STANDAARD.paginasEs = ['Comida caliente', 'Tablero de cocina'];
STANDAARD.categorieenEs = { Soep: 'Sopa', Eiwit: 'Proteína', Groenten: 'Verduras', Koolhydraat: 'Carbohidrato', Saus: 'Salsa',
  Europrof: 'Europrof', Dessert: 'Postre', Extra: 'Extra', Salade: 'Ensalada' };

/* ───────────── Entrada de la web app y menú ───────────── */

function doGet() {
  asegurarHojas_();
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(cfg_().titel)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Weekmenu')
    .addItem('Crear pestañas de la app', 'prepararHojas')
    .addSeparator()
    .addItem('Importar menús antiguos…', 'importarMenuAntiguo')
    .addToUi();
}

function prepararHojas() { HOJAS_OK = false; asegurarHojas_(); }

let HOJAS_OK = false;
function asegurarHojas_() {
  if (HOJAS_OK) return;
  HOJAS_OK = true;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(KOPPEN).forEach(naam => {
    if (ss.getSheetByName(naam)) return;
    const sh = ss.insertSheet(naam), kop = KOPPEN[naam];
    sh.getRange(1, 1, 1, kop.length).setValues([kop]).setFontWeight('bold');
    sh.setFrozenRows(1);
    (TEKSTKOL[naam] || []).forEach(c => sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@'));
    if (naam === SH.CFG) {
      const c = JSON.parse(JSON.stringify(STANDAARD));
      c.rotatie.start = iso_(lunesDe_(hoy_()));
      sh.getRange(2, 1).setValue(JSON.stringify(c));
    }
  });
}

/* ───────────── Configuración ───────────── */

let CFG_CACHE = null;
function cfg_() {
  if (CFG_CACHE) return CFG_CACHE;
  let c = {};
  try { c = JSON.parse(String(hoja_(SH.CFG).getRange(2, 1).getValue() || '{}')); } catch (e) { c = {}; }
  const d = JSON.parse(JSON.stringify(STANDAARD));
  Object.keys(d).forEach(k => { if (!(k in c)) c[k] = d[k]; });
  c.rotatie = Object.assign({ weken: 6, start: '' }, c.rotatie || {});
  // configuraciones guardadas antes de tener nombres en español: se completan con los de por defecto
  if (['Europrof · Weekmenu', 'Weken Menu'].includes(c.titel)) c.titel = 'Weekmenu';          // nombre nuevo de la app
  if (['Europrof · Menú semanal', 'Weken Menu'].includes(c.titelEs)) c.titelEs = 'Weekmenu';
  (c.rijen || []).forEach(r => { if (!('label_es' in r)) r.label_es = ES_RIJ[r.id] || ''; });
  (c.secties || []).forEach(x => { if (!('naam_es' in x)) x.naam_es = ES_SEC[x.id] || ''; });
  CFG_CACHE = c;
  return c;
}
function publiekCfg_() { const c = JSON.parse(JSON.stringify(cfg_())); delete c.pin; return c; }
const rij_ = id => cfg_().rijen.find(r => r.id === id);

function apiCheckPin(pin) { return String(pin || '') === String(cfg_().pin); }
function checkPin_(pin) { if (!apiCheckPin(pin)) throw new Error('PIN'); }

function apiInit() {
  return { cfg: publiekCfg_(), vandaag: iso_(hoy_()), gerechten: gerechtenLicht_(), eerder: eerder_() };
}
function apiStandaard() { const c = JSON.parse(JSON.stringify(STANDAARD)); delete c.pin; c.rotatie.start = cfg_().rotatie.start; return c; }

function apiSaveConfig(pin, c) {
  checkPin_(pin);
  if (!c || !Array.isArray(c.rijen) || !Array.isArray(c.secties)) throw new Error('Config');
  const oud = cfg_();
  c.pin = String(c.nieuwePin || '').trim() || oud.pin;
  delete c.nieuwePin;
  const s = parseFecha(c.rotatie && c.rotatie.start);
  c.rotatie = { weken: Math.max(1, Math.min(12, Number(c.rotatie && c.rotatie.weken) || 6)), start: s ? iso_(lunesDe_(s)) : '' };
  c.herhaalDagen = Math.max(0, Number(c.herhaalDagen) || 0);
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { hoja_(SH.CFG).getRange(2, 1).setValue(JSON.stringify(c)); } finally { lock.releaseLock(); }
  log_('Instellingen opgeslagen', '', '', '');
  CFG_CACHE = null;
  return apiInit();
}

/* ───────────── Tablas con clave (Menu y Rotatie) ───────────── */

const TAB_CACHE = {};
function tab_(naam, nKey) {
  if (TAB_CACHE[naam]) return TAB_CACHE[naam];
  const sh = hoja_(naam), vals = sh.getDataRange().getValues(), breed = KOPPEN[naam].length, rows = [];
  for (let i = 1; i < vals.length; i++) {
    const r = vals[i];
    const k = r.slice(0, nKey).map((v, j) => v instanceof Date ? iso_(v) : (j === nKey - 1 ? String(Number(v) || 1) : String(v).trim()));
    if (!k[0] || !k[1]) continue;
    rows.push({ n: i + 1, k: k.join('|'), v: r.slice(nKey, breed) });
  }
  return TAB_CACHE[naam] = { sh: sh, nKey: nKey, breed: breed, rows: rows };
}
function tabMap_(t) { const m = {}; t.rows.forEach(r => m[r.k] = String(r.v[0] == null ? '' : r.v[0])); return m; }

// Una casilla: v = [valores…] o null para borrar
function tabZet_(t, k, v) {
  const i = t.rows.findIndex(r => r.k === k);
  if (v === null) {
    if (i < 0) return;
    const n = t.rows[i].n;
    t.sh.deleteRow(n); t.rows.splice(i, 1);
    t.rows.forEach(r => { if (r.n > n) r.n--; });
    return;
  }
  if (i >= 0) { t.sh.getRange(t.rows[i].n, t.nKey + 1, 1, v.length).setValues([v]); t.rows[i].v = v; return; }
  const n = t.sh.getLastRow() + 1;
  t.sh.getRange(n, 1, 1, t.nKey).setNumberFormat('@');
  t.sh.getRange(n, 1, 1, t.nKey + v.length).setValues([k.split('|').concat(v)]);
  t.rows.push({ n: n, k: k, v: v });
}

// Muchas casillas a la vez: { clave: [valores…] | null }. Reescribe la pestaña entera (rápido).
function tabBatch_(t, cambios) {
  const m = new Map(t.rows.map(r => [r.k, r.v]));
  Object.keys(cambios).forEach(k => { if (cambios[k] === null) m.delete(k); else m.set(k, cambios[k]); });
  const ancho = t.breed - t.nKey;
  const out = [...m.entries()].map(([k, v]) => { const r = k.split('|').concat(v.slice(0, ancho)); while (r.length < t.breed) r.push(''); return r; });
  if (t.sh.getLastRow() > 1) t.sh.getRange(2, 1, t.sh.getLastRow() - 1, t.breed).clearContent();
  if (out.length) {
    t.sh.getRange(2, 1, out.length, t.nKey).setNumberFormat('@');
    t.sh.getRange(2, 1, out.length, t.breed).setValues(out);
  }
  t.rows = out.map((r, i) => ({ n: i + 2, k: r.slice(0, t.nKey).join('|'), v: r.slice(t.nKey) }));
}

/* ───────────── Rotación ───────────── */

// Número de semana del ciclo (1…N) para el lunes dado; 0 = no hay rotación (antes del inicio o sin configurar)
function rotNr_(lunes) {
  const r = cfg_().rotatie, s = parseFecha(r.start);
  if (!s || !(r.weken > 0)) return 0;
  const sl = lunesDe_(s);
  if (lunes < sl) return 0;
  return Math.round((lunes - sl) / 6048e5) % r.weken + 1;
}
// Índice: "semana|día" → { "rij|vak": valor }
let ROTIDX = null;
function rotIndex_() {
  if (ROTIDX) return ROTIDX;
  ROTIDX = {};
  tab_(SH.ROT, 4).rows.forEach(r => {
    const p = r.k.split('|'), v = String(r.v[0] == null ? '' : r.v[0]).trim();
    if (!v) return;
    (ROTIDX[p[0] + '|' + p[1]] = ROTIDX[p[0] + '|' + p[1]] || {})[p[2] + '|' + p[3]] = v;
  });
  return ROTIDX;
}
function basisVan_(d) { const nr = rotNr_(lunesDe_(d)); return nr ? (rotIndex_()[nr + '|' + ((d.getDay() + 6) % 7)] || {}) : {}; }

// Lo que vale de verdad en cada casilla entre dos fechas (rotación + lo escrito a mano)
function effectief_(vanD, totD) {
  const out = {}, ri = rotIndex_();
  for (let d = vanD; d <= totD; d = addDays(d, 1)) {
    const nr = rotNr_(lunesDe_(d)); if (!nr) continue;
    const f = iso_(d), b = ri[nr + '|' + ((d.getDay() + 6) % 7)] || {};
    Object.keys(b).forEach(k => out[f + '|' + k] = b[k]);
  }
  const vi = iso_(vanD), ti = iso_(totD);
  tab_(SH.MENU, 3).rows.forEach(r => {
    const f = r.k.slice(0, 10);
    if (f < vi || f > ti) return;
    const v = String(r.v[0] == null ? '' : r.v[0]).trim();
    if (v) out[r.k] = v; else delete out[r.k];
  });
  return out;
}
// Historial de platos: nombre en minúsculas → [fechas]
function hist_(vanD, totD) {
  const ger = new Set(cfg_().rijen.filter(r => r.soort === 'gerecht').map(r => r.id)), eff = effectief_(vanD, totD), out = {};
  Object.keys(eff).forEach(k => {
    const p = k.split('|'); if (!ger.has(p[1])) return;
    (out[eff[k].toLowerCase()] = out[eff[k].toLowerCase()] || []).push(p[0]);
  });
  return out;
}

/* ───────────── API: semana ───────────── */

function apiWeek(fechaIso) {
  const cfg = cfg_(), lunes = lunesDe_(parseFecha(fechaIso) || hoy_());
  const dias = []; for (let i = 0; i < 7; i++) dias.push(addDays(lunes, i));
  const isoD = dias.map(iso_), set = new Set(isoD), nr = rotNr_(lunes), ri = rotIndex_(), basis = {}, hand = {};
  if (nr) dias.forEach((d, i) => { const b = ri[nr + '|' + i] || {}; Object.keys(b).forEach(k => basis[isoD[i] + '|' + k] = b[k]); });
  tab_(SH.MENU, 3).rows.forEach(r => { if (set.has(r.k.slice(0, 10))) hand[r.k] = String(r.v[0] == null ? '' : r.v[0]); });
  const acts = leerActividades_(), dieten = leerDieten_();
  return {
    lunes: isoD[0], semana: isoWeek_(lunes), rotNr: nr, rotWeken: cfg.rotatie.weken,
    dias: dias.map((d, i) => ({ iso: isoD[i], act: actsDag_(d, acts), dieten: dieten.filter(x => actief_(x, isoD[i])) })),
    basis: basis, hand: hand,
    hist: hist_(addDays(lunes, -730), addDays(lunes, 97)),
  };
}

// Guarda una casilla. Si queda igual que la rotación, se borra lo escrito a mano.
function apiSaveCel(pin, k, waarde) {
  checkPin_(pin);
  waarde = String(waarde == null ? '' : waarde).trim();
  const p = k.split('|'), d = parseFecha(p[0]);
  if (!d || p.length !== 3) throw new Error('Casilla');
  const b = basisVan_(d)[p[1] + '|' + p[2]] || '';
  const t = tab_(SH.MENU, 3), r0 = t.rows.find(r => r.k === k), oud = r0 ? String(r0.v[0]) : b;
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  let nieuw = [];
  try {
    tabZet_(t, k, waarde === b ? null : [waarde, 'hand', new Date()]);
    const rij = rij_(p[1]);
    if (rij && rij.soort === 'gerecht' && waarde) nieuw = zorgGerechten_([[waarde, rij.categorie]]);
  } finally { lock.releaseLock(); }
  if (oud !== waarde) log_('Menu', k, oud, waarde);
  return { hand: waarde !== b, basis: b, nieuw: nieuw };
}

function apiHerstel(pin, k) {
  checkPin_(pin);
  const p = k.split('|'), b = basisVan_(parseFecha(p[0]))[p[1] + '|' + p[2]] || '';
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { tabZet_(tab_(SH.MENU, 3), k, null); } finally { lock.releaseLock(); }
  log_('Terug naar rotatie', k, '', b);
  return { basis: b };
}

// Muchas casillas a la vez (Auto-aanvullen): lijst = [[clave, valor], …]
function apiSaveBatch(pin, lijst) {
  checkPin_(pin);
  const cambios = {}, paren = [];
  (lijst || []).forEach(x => {
    const k = x[0], v = String(x[1] == null ? '' : x[1]).trim(), p = k.split('|'), d = parseFecha(p[0]);
    if (!d) return;
    const b = basisVan_(d)[p[1] + '|' + p[2]] || '';
    cambios[k] = v === b ? null : [v, 'auto', new Date()];
    const r = rij_(p[1]); if (r && r.soort === 'gerecht' && v) paren.push([v, r.categorie]);
  });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { tabBatch_(tab_(SH.MENU, 3), cambios); zorgGerechten_(paren); } finally { lock.releaseLock(); }
  log_('Automatisch aangevuld', Object.keys(cambios).length + ' vakjes', '', '');
  return apiWeek(lijst && lijst.length ? lijst[0][0].slice(0, 10) : iso_(hoy_()));
}

// Borra todo lo escrito a mano de la semana: vuelve a quedar como la rotación.
function apiHerstelWeek(pin, fechaIso) {
  checkPin_(pin);
  const lunes = lunesDe_(parseFecha(fechaIso)), set = new Set();
  for (let i = 0; i < 7; i++) set.add(iso_(addDays(lunes, i)));
  const t = tab_(SH.MENU, 3), cambios = {};
  t.rows.forEach(r => { if (set.has(r.k.slice(0, 10))) cambios[r.k] = null; });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { tabBatch_(t, cambios); } finally { lock.releaseLock(); }
  log_('Week terug naar rotatie', iso_(lunes), Object.keys(cambios).length + ' wijzigingen', '');
  return apiWeek(fechaIso);
}

// Copia el menú de otra semana (lo que se veía: rotación + cambios) a esta semana.
function apiKopieer(pin, doelIso, bronIso) {
  checkPin_(pin);
  const L = lunesDe_(parseFecha(doelIso)), B = lunesDe_(parseFecha(bronIso));
  if (iso_(L) === iso_(B)) throw new Error('Zelfde week');
  const eff = effectief_(B, addDays(B, 6)), cambios = {};
  const rijen = cfg_().rijen.filter(r => r.soort === 'gerecht' || r.soort === 'tekst');
  for (let i = 0; i < 7; i++) {
    const dT = addDays(L, i), fT = iso_(dT), fB = iso_(addDays(B, i)), bT = basisVan_(dT);
    rijen.forEach(r => {
      for (let s = 1; s <= (r.aantal || 1); s++) {
        const v = eff[fB + '|' + r.id + '|' + s] || '', b = bT[r.id + '|' + s] || '';
        cambios[fT + '|' + r.id + '|' + s] = v === b ? null : [v, 'kopie', new Date()];
      }
    });
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { tabBatch_(tab_(SH.MENU, 3), cambios); } finally { lock.releaseLock(); }
  log_('Week gekopieerd', iso_(B) + ' → ' + iso_(L), '', '');
  return apiWeek(doelIso);
}

// Guarda el menú de esta semana como semana nr del ciclo de rotación.
function apiNaarRotatie(pin, fechaIso, nr) {
  checkPin_(pin);
  nr = Number(nr);
  if (!(nr >= 1 && nr <= cfg_().rotatie.weken)) throw new Error('Rotatieweek');
  const L = lunesDe_(parseFecha(fechaIso)), eff = effectief_(L, addDays(L, 6));
  const rijen = cfg_().rijen.filter(r => r.soort === 'gerecht' || r.soort === 'tekst');
  const rt = tab_(SH.ROT, 4), cambios = {};
  rt.rows.forEach(r => { if (r.k.split('|')[0] === String(nr)) cambios[r.k] = null; });
  for (let i = 0; i < 7; i++) {
    const f = iso_(addDays(L, i));
    rijen.forEach(r => { for (let s = 1; s <= (r.aantal || 1); s++) {
      const v = eff[f + '|' + r.id + '|' + s]; if (v) cambios[nr + '|' + i + '|' + r.id + '|' + s] = [v];
    } });
  }
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    tabBatch_(rt, cambios); ROTIDX = null;
    if (rotNr_(L) === nr) {                       // esta misma semana: lo escrito a mano ya es igual a la rotación
      const set = new Set(); for (let i = 0; i < 7; i++) set.add(iso_(addDays(L, i)));
      const mt = tab_(SH.MENU, 3), weg = {};
      mt.rows.forEach(r => { if (set.has(r.k.slice(0, 10))) weg[r.k] = null; });
      tabBatch_(mt, weg);
    }
  } finally { lock.releaseLock(); }
  log_('Week naar rotatie', iso_(L) + ' → week ' + nr, '', '');
  return apiWeek(fechaIso);
}

/* ───────────── API: rotación ───────────── */

function apiRotatie() {
  const c = cfg_();
  return { map: tabMap_(tab_(SH.ROT, 4)), nr: rotNr_(lunesDe_(hoy_())), weken: c.rotatie.weken, start: c.rotatie.start };
}
function apiSaveRot(pin, k, waarde) {
  checkPin_(pin);
  waarde = String(waarde == null ? '' : waarde).trim();
  const p = k.split('|'); if (p.length !== 4) throw new Error('Casilla');
  const t = tab_(SH.ROT, 4), r0 = t.rows.find(r => r.k === k);
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  let nieuw = [];
  try {
    tabZet_(t, k, waarde ? [waarde] : null);
    const rij = rij_(p[2]);
    if (rij && rij.soort === 'gerecht' && waarde) nieuw = zorgGerechten_([[waarde, rij.categorie]]);
  } finally { lock.releaseLock(); }
  log_('Rotatie', k, r0 ? String(r0.v[0]) : '', waarde);
  return { nieuw: nieuw };
}

/* ───────────── API: platos ───────────── */

function leerGerechten_() {
  return hoja_(SH.GER).getDataRange().getValues().slice(1).map(r => ({
    naam: String(r[0]).trim(), categorie: String(r[1] || '').trim(), tags: String(r[2] || '').trim(),
    notitie: String(r[3] || '').trim(), actief: !(r[4] === false || String(r[4]).toUpperCase() === 'FALSE'),
  })).filter(g => g.naam);
}
function gerechtenLicht_() { return leerGerechten_().map(g => ({ naam: g.naam, categorie: g.categorie, tags: g.tags, actief: g.actief })); }

// Añade a la biblioteca los platos que todavía no están. paren = [[naam, categorie], …]
// paren = [[naam, categorie, notitie?, actief?], …]
const isNegeer_ = n => (cfg_().negeer || []).some(x => String(x).trim().toLowerCase() === String(n).trim().toLowerCase());
function zorgGerechten_(paren) {
  if (!paren || !paren.length) return [];
  const sh = hoja_(SH.GER);
  const ya = new Set(leerGerechten_().map(g => g.naam.toLowerCase())), nuevos = [];
  paren.forEach(p => {
    const n = String(p[0] || '').trim(); if (!n || ya.has(n.toLowerCase()) || isNegeer_(n)) return;
    ya.add(n.toLowerCase()); nuevos.push([n, p[1] || '', '', p[2] || '', p[3] !== false]);
  });
  if (nuevos.length) sh.getRange(sh.getLastRow() + 1, 1, nuevos.length, 5).setValues(nuevos);
  return nuevos.map(r => ({ naam: r[0], categorie: r[1], tags: '', actief: r[4] }));
}

// Lista con estadísticas: cuántas veces, última vez y próxima vez (rotación + menús)
function apiGerechten() {
  const hoy = iso_(hoy_()), ger = new Set(cfg_().rijen.filter(r => r.soort === 'gerecht').map(r => r.id)), st = {};
  const eff = effectief_(addDays(hoy_(), -730), addDays(hoy_(), 120));
  Object.keys(eff).forEach(k => {
    const p = k.split('|'); if (!ger.has(p[1])) return;
    const n = eff[k].toLowerCase(), s = st[n] = st[n] || { n: 0, laatst: '', volgende: '' };
    s.n++;
    if (p[0] <= hoy) { if (p[0] > s.laatst) s.laatst = p[0]; }
    else if (!s.volgende || p[0] < s.volgende) s.volgende = p[0];
  });
  return leerGerechten_().map(g => Object.assign(g, st[g.naam.toLowerCase()] || { n: 0, laatst: '', volgende: '' }));
}

// Crea o cambia un plato. Si se cambia el nombre y hernoem = true, se cambia también en todos los menús y la rotación.
function apiSaveGerecht(pin, oud, g, hernoem) {
  checkPin_(pin);
  const naam = String(g.naam || '').trim(); if (!naam) throw new Error('Naam');
  oud = String(oud || '').trim();
  const sh = hoja_(SH.GER), vals = sh.getDataRange().getValues();
  const zoek = n => { for (let r = 1; r < vals.length; r++) if (String(vals[r][0]).trim().toLowerCase() === n.toLowerCase()) return r + 1; return 0; };
  const rOud = oud ? zoek(oud) : 0, rNaam = zoek(naam);
  if (rNaam && rNaam !== rOud) throw new Error('DUBBEL');
  const rij = [naam, String(g.categorie || ''), String(g.tags || '').trim(), String(g.notitie || '').trim(), g.actief !== false];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (rOud) sh.getRange(rOud, 1, 1, 5).setValues([rij]);
    else sh.getRange(sh.getLastRow() + 1, 1, 1, 5).setValues([rij]);
    if (hernoem && oud && oud !== naam) hernoemOveral_(oud, naam);
  } finally { lock.releaseLock(); }
  log_('Gerecht', naam, oud, JSON.stringify(rij));
  return apiGerechten();
}
function hernoemOveral_(oud, naam) {
  const ger = new Set(cfg_().rijen.filter(r => r.soort === 'gerecht').map(r => r.id)), o = oud.toLowerCase();
  [[SH.MENU, 3, 1], [SH.ROT, 4, 2]].forEach(([sh, nk, ri]) => {
    const t = tab_(sh, nk), cambios = {};
    t.rows.forEach(r => {
      if (ger.has(r.k.split('|')[ri]) && String(r.v[0]).trim().toLowerCase() === o) cambios[r.k] = [naam].concat(r.v.slice(1));
    });
    if (Object.keys(cambios).length) tabBatch_(t, cambios);
  });
  ROTIDX = null;
}
function apiDelGerecht(pin, naam) {
  checkPin_(pin);
  const sh = hoja_(SH.GER), vals = sh.getDataRange().getValues();
  for (let r = vals.length - 1; r >= 1; r--) if (String(vals[r][0]).trim().toLowerCase() === String(naam).trim().toLowerCase()) sh.deleteRow(r + 1);
  log_('Gerecht verwijderd', naam, '', '');
  return apiGerechten();
}

// Textos usados antes en las filas de texto (para los desplegables): rij → [valores, del más usado al menos]
function eerder_() {
  const tekst = new Set(cfg_().rijen.filter(r => r.soort !== 'gerecht').map(r => r.id)), per = {};
  const add = (rij, v) => { v = String(v == null ? '' : v).trim(); if (!v || !tekst.has(rij)) return; const m = per[rij] = per[rij] || {}; m[v] = (m[v] || 0) + 1; };
  tab_(SH.MENU, 3).rows.forEach(r => add(r.k.split('|')[1], r.v[0]));
  tab_(SH.ROT, 4).rows.forEach(r => add(r.k.split('|')[2], r.v[0]));
  const out = {};
  Object.keys(per).forEach(k => out[k] = Object.entries(per[k]).sort((a, b) => b[1] - a[1]).slice(0, 80).map(x => x[0]));
  return out;
}

/* ───────────── API: dietas ───────────── */

const bool_ = v => v === true || ['TRUE', 'JA', 'X', 'SI', 'SÍ', '1'].includes(String(v).trim().toUpperCase());
function leerDieten_() {
  return hoja_(SH.DIEET).getDataRange().getValues().slice(1).map(r => ({
    naam: String(r[0]).trim(), wat: String(r[1] || '').trim(), vermijd: String(r[2] || '').trim(),
    van: isoOVacio_(r[3]), tot: isoOVacio_(r[4]), wm: bool_(r[5]), bm: bool_(r[6]), ontbijt: bool_(r[7]),
  })).filter(x => x.naam || x.wat);
}
const actief_ = (x, iso) => (!x.van || x.van <= iso) && (!x.tot || iso <= x.tot);
function apiDieten() { return leerDieten_(); }
function apiSaveDieten(pin, lijst) {
  checkPin_(pin);
  const sh = hoja_(SH.DIEET);
  const vals = (lijst || []).filter(x => String(x.naam || '').trim() || String(x.wat || '').trim()).map(x =>
    [String(x.naam || '').trim(), String(x.wat || '').trim(), String(x.vermijd || '').trim(), isoOVacio_(x.van), isoOVacio_(x.tot), !!x.wm, !!x.bm, !!x.ontbijt]);
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 8).clearContent();
    if (vals.length) { sh.getRange(2, 4, vals.length, 2).setNumberFormat('@'); sh.getRange(2, 1, vals.length, 8).setValues(vals); }
  } finally { lock.releaseLock(); }
  log_('Diëten opgeslagen', vals.length + ' regels', '', '');
  return leerDieten_();
}

/* ───────────── API: calendario ───────────── */

const idUitUrl_ = s => { const m = String(s).match(/\/d\/([a-zA-Z0-9_-]+)/); return m ? m[1] : String(s).trim(); };
function kalHoja_() {
  const id = String(cfg_().kalenderId || '').trim();
  if (!id) return { sh: hoja_(SH.KAL), extern: false };
  try { const ss = SpreadsheetApp.openById(idUitUrl_(id)); return { sh: ss.getSheetByName(cfg_().kalenderTab || 'Kalender') || ss.getSheets()[0], extern: true }; }
  catch (e) { return { sh: null, extern: true, fout: String(e.message || e) }; }
}
function kalRijen_() {
  const k = kalHoja_(); if (!k.sh) return { rijen: [], extern: k.extern, fout: k.fout || 'Kalender' };
  const values = k.sh.getDataRange().getValues();
  // La fila de encabezados puede no ser la primera (p. ej. la exportación CDR: título, vacía, encabezados)
  let hr = values.findIndex((row, i) => i < 10 && row.some(h => /^(begindatum|start date)/i.test(String(h).trim())));
  if (hr < 0) hr = 0;
  const head = values[hr].map(h => String(h).trim().toLowerCase());
  const col = (...names) => head.findIndex(h => names.some(n => h.indexOf(n) === 0));
  const c = { b: col('begindatum', 'start date'), bt: col('begintijd', 'start time'), e: col('einddatum', 'end date'), et: col('eindtijd', 'end time'),
              a: col('activiteit', 'activity'), o: col('org', 'attendants'), h: col('huis') };
  const cdr = head.some(h => h.indexOf('attendants') === 0);   // formato CDR: "crt" + "SSS+" → "crt SSS+"
  const rijen = [];
  for (let r = hr + 1; r < values.length; r++) {
    const v = values[r];
    let a = String(v[c.a] || '').replace(/\s+/g, ' ').trim();
    if (cdr && a && c.o >= 0 && String(v[c.o] || '').trim()) a += ' ' + String(v[c.o]).trim();
    if (!a) continue;
    rijen.push({ begin: isoOVacio_(v[c.b]), beginTijd: horaTexto_(v[c.bt]), eind: isoOVacio_(v[c.e]), eindTijd: horaTexto_(v[c.et]),
                 activiteit: a, org: c.o >= 0 ? String(v[c.o] || '').trim() : '', huis: c.h >= 0 ? String(v[c.h] || '').trim() : '' });
  }
  rijen.sort((a, b) => a.begin < b.begin ? -1 : a.begin > b.begin ? 1 : 0);
  return { rijen: rijen, extern: k.extern };
}
function apiKalender() { return kalRijen_(); }

// Importa una exportación del calendario (p. ej. CDR_ZW_ALL_….xlsx, leída en el navegador).
// Las actividades que ya había entre van y tot se reemplazan; las de fuera de ese periodo se quedan.
function apiImportKalender(pin, filas, van, tot) {
  checkPin_(pin);
  if (String(cfg_().kalenderId || '').trim()) throw new Error('EXTERN');
  const nuevas = (filas || []).filter(f => f.begin && f.activiteit);
  const blijven = kalRijen_().rijen.filter(r => (r.eind || r.begin) < van || r.begin > tot);
  const sh = hoja_(SH.KAL);
  const vals = blijven.concat(nuevas).sort((a, b) => a.begin < b.begin ? -1 : a.begin > b.begin ? 1 : 0)
    .map(f => [f.begin, f.beginTijd || '', f.eind || '', f.eindTijd || '', f.activiteit, f.org || '', f.huis || '']);
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
    if (vals.length) { sh.getRange(2, 1, vals.length, 4).setNumberFormat('@'); sh.getRange(2, 1, vals.length, 7).setValues(vals); }
  } finally { lock.releaseLock(); }
  log_('Kalender geïmporteerd', van + ' → ' + tot, '', nuevas.length + ' activiteiten');
  return kalRijen_();
}
function apiSaveKalender(pin, filas) {
  checkPin_(pin);
  if (String(cfg_().kalenderId || '').trim()) throw new Error('EXTERN');
  const sh = hoja_(SH.KAL);
  const vals = (filas || []).filter(f => f.begin && f.activiteit).map(f =>
    [f.begin, f.beginTijd || '', f.eind || '', f.eindTijd || '', f.activiteit, f.org || '', f.huis || '']);
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 7).clearContent();
    if (vals.length) { sh.getRange(2, 1, vals.length, 4).setNumberFormat('@'); sh.getRange(2, 1, vals.length, 7).setValues(vals); }
  } finally { lock.releaseLock(); }
  log_('Kalender opgeslagen', vals.length + ' activiteiten', '', '');
  return kalRijen_();
}

function leerActividades_() {
  const cfg = cfg_(), H = cfg.huizen.map(h => String(h).toLowerCase());
  return kalRijen_().rijen.map(r => {
    const ini = parseFecha(r.begin); if (!ini) return null;
    let fin = parseFecha(r.eind) || ini; if (fin < ini) fin = ini;
    if (!r.org && fin > ini && !cfg.vakanties) return null;
    let h = r.huis || cfg.kalenderHuis || '*';
    if (h !== '*') { const i = H.indexOf(String(h).toLowerCase()); h = i >= 0 ? cfg.huizen[i] : '*'; }
    return { nombre: r.activiteit, ini: ini, fin: fin, hIni: hora(r.beginTijd), hFin: hora(r.eindTijd), huis: h };
  }).filter(Boolean);
}
function actsDag_(d, acts) {
  const out = {}, t = d.getTime(), H = cfg_().huizen;
  acts.forEach(a => {
    if (a.ini.getTime() > t || t > a.fin.getTime()) return;
    const txt = textoAct_(a, t);
    (a.huis === '*' ? H : [a.huis]).forEach(h => (out[h] = out[h] || []).push(txt));
  });
  return out;
}
function textoAct_(a, t) {
  const esIni = a.ini.getTime() === t, esFin = a.fin.getTime() === t;
  if (esIni && esFin) return a.hIni ? a.nombre + ' (' + a.hIni + (a.hFin ? '-' + a.hFin : '') + ' uur)' : a.nombre;
  if (esIni && a.hIni) return a.nombre + ' (' + a.hIni + ' uur)';
  if (esFin && a.hFin) return a.nombre + ' (tot ' + a.hFin + ' uur)';
  return a.nombre;
}

/* ───────────── Importar los menús antiguos (formato de bloques por semana) ───────────── */

function importarMenuAntiguo() {
  asegurarHojas_();
  const ui = SpreadsheetApp.getUi();
  const a = ui.prompt('Importar menús antiguos', 'URL o ID de la hoja con los menús antiguos.\nDéjalo vacío si están en esta misma hoja.', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const ss = a.getResponseText().trim() ? SpreadsheetApp.openById(idUitUrl_(a.getResponseText())) : SpreadsheetApp.getActiveSpreadsheet();
  const kandidaten = ss.getSheets().map(s => s.getName()).filter(n => !(n in KOPPEN) && heeftBlokken_(ss.getSheetByName(n)));
  if (!kandidaten.length) { ui.alert('No encontré pestañas con semanas ("maand:" + "datum").'); return; }
  const b = ui.prompt('Importar menús antiguos', 'Pestañas con semanas encontradas:\n\n' + kandidaten.join('\n') +
    '\n\nDeja vacío para importarlas todas, o escribe los nombres separados por ;', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  const namen = b.getResponseText().trim() ? b.getResponseText().split(';').map(s => s.trim()).filter(Boolean) : kandidaten;
  const res = importeer_(ss, namen);
  ui.alert('Importadas ' + res.weken + ' semanas: ' + res.waarden + ' casillas y ' + res.gerechten + ' platos nuevos en Gerechten.\n' +
           'Las casillas que ya tenían algo no se han tocado.');
}
function heeftBlokken_(sh) {
  const v = sh.getRange(1, 1, Math.min(sh.getLastRow() || 1, 400), Math.min(sh.getLastColumn() || 1, 2)).getValues();
  return v.some(r => norm_(r[0]).indexOf('maand') === 0) && v.some(r => norm_(r[1]) === 'datum');
}
const norm_ = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9+]+/g, ' ').trim();
const MAAND_ = { jan: 0, feb: 1, mrt: 2, maa: 2, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dec: 11 };

function datumsBlok_(maandTxt, dagen, jaar) {
  let m = MAAND_[norm_(maandTxt).split(' ')[0].slice(0, 3)];
  if (m === undefined) return null;
  let y = jaar, prev = 0; const out = [];
  for (let c = 0; c < 7; c++) {
    const n = parseInt(String(dagen[c] == null ? '' : dagen[c]).trim(), 10);
    if (!(n >= 1 && n <= 31)) { out.push(out.length && out[out.length - 1] ? iso_(addDays(parseFecha(out[out.length - 1]), 1)) : null); continue; }
    if (prev && n < prev) { m++; if (m > 11) { m = 0; y++; } }
    prev = n; out.push(iso_(new Date(y, m, n)));
  }
  return out.some(Boolean) ? out : null;
}

function importeer_(ss, namen) {
  const cfg = cfg_(), hoy = iso_(hoy_()), labels = [];
  cfg.rijen.forEach(r => String(r.imp || r.label).split('|').forEach(l => { const n = norm_(l); if (n) labels.push({ n: n, r: r }); }));
  const zoek = (lab, pagina) => {
    const n = norm_(lab); if (!n) return null;
    let c = labels.filter(x => x.n === n);
    if (!c.length) { c = labels.filter(x => n.indexOf(x.n + ' ') === 0); const max = Math.max(0, ...c.map(x => x.n.length)); c = c.filter(x => x.n.length === max); }
    if (!c.length) return null;
    return (c.find(x => x.r.pagina === pagina) || c[0]).r;
  };
  const t = tab_(SH.MENU, 3), bestaand = new Set(t.rows.map(r => r.k)), cambios = {}, stats = {}, weken = new Set();
  let waarden = 0;
  namen.forEach(naam => {
    const sh = ss.getSheetByName(naam); if (!sh) return;
    const v = sh.getDataRange().getValues();
    let datums = null, pagina = 1, vorig = '', jaar = hoy_().getFullYear(), vorigJaar = null, vorigEerste = null;
    for (let i = 0; i < v.length; i++) {
      if (norm_(v[i][0]).indexOf('maand') === 0) {
        datums = null;
        for (let j = i + 1; j <= i + 3 && j < v.length; j++) {
          if (norm_(v[j][1]) !== 'datum') continue;
          const y = parseInt(String(v[j][0]).trim(), 10), expliciet = y > 1999 && y < 2100;
          if (expliciet) jaar = y;
          datums = datumsBlok_(v[i][1], v[j].slice(2, 9), jaar);
          // año no actualizado tras diciembre ("JAN" con 2026 después de "DEC 2026") → año siguiente
          if (datums && vorigEerste && jaar === vorigJaar) {
            const eerste = parseFecha(datums.find(Boolean));
            if (eerste < addDays(vorigEerste, -200)) { jaar++; datums = datumsBlok_(v[i][1], v[j].slice(2, 9), jaar); }
          }
          i = j; break;
        }
        if (datums) {
          const sig = datums.join(); pagina = sig === vorig ? pagina + 1 : 1; vorig = sig;
          vorigJaar = jaar; vorigEerste = parseFecha(datums.find(Boolean));
          weken.add(iso_(lunesDe_(vorigEerste)));
        }
        continue;
      }
      if (!datums) continue;
      const r = zoek(v[i][1], pagina); if (!r) continue;
      for (let c = 0; c < 7; c++) {
        const f = datums[c]; if (!f) continue;
        if (r.soort === 'activiteit' && f >= hoy) continue;     // las actividades futuras vienen del Kalender
        const regels = String(v[i][c + 2] == null ? '' : v[i][c + 2]).split(/\n/).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s && !/^-+$/.test(s));
        if (!regels.length) continue;
        const n = (r.soort === 'gerecht' || r.soort === 'tekst') ? (r.aantal || 1) : 1;
        const slots = n > 1 ? regels.slice(0, n - 1).concat([regels.slice(n - 1).join(' ')]) : [regels.join(' ')];
        slots.forEach((w, si) => {
          if (!w) return;
          let url = '';
          if (r.soort === 'gerecht') {                            // un enlace dentro del plato → a la nota del plato
            const m = w.match(/https?:\/\/\S+/);
            if (m) { url = m[0]; w = w.replace(m[0], ' ').replace(/\s+/g, ' ').replace(/[\s:,-]+$/, '').trim() || w; }
          }
          const k = f + '|' + r.id + '|' + (si + 1);
          if (bestaand.has(k) || cambios[k]) return;
          cambios[k] = [w, 'import', new Date()]; waarden++;
          if (r.soort === 'gerecht' && !isNegeer_(w)) {
            const s = stats[w.toLowerCase()] = stats[w.toLowerCase()] || { naam: w, cat: {}, n: 0, laatst: '', url: '' };
            s.n++; s.cat[r.categorie] = (s.cat[r.categorie] || 0) + 1; if (f > s.laatst) s.laatst = f; if (url && !s.url) s.url = url;
          }
        });
      }
    }
  });
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  let nieuw = [];
  // A la biblioteca: activos los que se repiten o se usaron en el último medio año; los demás, inactivos (se encuentran escribiendo)
  const medioAno = iso_(addDays(hoy_(), -183));
  const paren = Object.values(stats).sort((a, b) => b.n - a.n).map(s => [s.naam,
    Object.keys(s.cat).sort((a, b) => s.cat[b] - s.cat[a])[0], s.url, s.n >= 2 || s.laatst >= medioAno]);
  try { tabBatch_(t, cambios); nieuw = zorgGerechten_(paren); } finally { lock.releaseLock(); }
  log_('Import', namen.join(', '), '', waarden + ' vakjes');
  return { weken: weken.size, waarden: waarden, gerechten: nieuw.length };
}

/* ───────────── Utilidades ───────────── */

function log_(actie, wat, oud, nieuw) { try { hoja_(SH.LOG).appendRow([new Date(), actie, wat, oud, nieuw]); } catch (e) {} }
function hoja_(n) { asegurarHojas_(); return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); }

function parseFecha(v) {
  if (v instanceof Date && !isNaN(v)) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return null;
}
function hora(v) {
  let h, mi;
  if (v instanceof Date) { h = v.getHours(); mi = v.getMinutes(); }
  else if (typeof v === 'number') { h = Math.floor(v); mi = Math.round((v - h) * 100); }
  else {
    const m = String(v || '').trim().match(/^(\d{1,2})(?:[:.](\d{1,2}))?$/);
    if (!m) return '';
    h = +m[1]; mi = m[2] ? +(m[2].length === 1 ? m[2] + '0' : m[2]) : 0;
  }
  return mi ? h + ':' + String(mi).padStart(2, '0') : String(h);
}
function horaTexto_(v) { const h = hora(v); if (!h) return ''; const [a, b] = h.split(':'); return String(a).padStart(2, '0') + ':' + (b || '00'); }
function hoy_() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function lunesDe_(d) { return addDays(d, -((d.getDay() + 6) % 7)); }
function iso_(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function isoOVacio_(v) { const d = parseFecha(v); return d ? iso_(d) : ''; }
function isoWeek_(lunes) {
  const jueves = addDays(lunes, 3), ene4 = new Date(jueves.getFullYear(), 0, 4);
  return 1 + Math.round((lunesDe_(jueves) - lunesDe_(ene4)) / 604800000);
}
