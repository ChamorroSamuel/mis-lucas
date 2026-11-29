// Mis Lucas: pantallas, cálculos y acciones. Los datos llegan de datos.js (Firebase o modo prueba).
import { nuevoId } from './datos.js';

// ---------- Utilidades ----------
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MES_C = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DOW = ['dom','lun','mar','mié','jue','vie','sáb'];
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtN = n => Math.abs(r2(n)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = n => (r2(n) < 0 ? '− ' : '') + 'S/ ' + fmtN(n);
const num = n => (r2(n) < 0 ? '−' : '') + fmtN(n);
const pctw = (a, b) => b > 0 ? Math.max(0, Math.min(100, a / b * 100)) : 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoyISO = () => iso(new Date());
function parseNum(s) {
  s = String(s || '').trim().replace(/\s/g, '');
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : 0;
}

// ---------- Ciclos de sueldo ----------
// Te pagan el último día de cada mes. Un ciclo empieza el día de pago y termina el día antes del siguiente.
// c = "mes absoluto" (año*12 + mes) del sueldo que lo paga. El sueldo de fin de noviembre paga diciembre.
const ultimoDe = t => new Date(Math.floor(t / 12), t % 12 + 1, 0);
const absDe = s => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; };
const mesNombre = t => MESES[((t % 12) + 12) % 12];
const ymDe = t => `${Math.floor(t / 12)}-${pad(t % 12 + 1)}`;
const mesTxt = ym => { const t = absDe(ym); return mesNombre(t) + ' ' + Math.floor(t / 12); };
const etiqueta = c => cap(mesNombre(c + 1)) + ' ' + Math.floor((c + 1) / 12);
const finDe = t => 'fin de ' + mesNombre(t) + ' ' + Math.floor(t / 12);
const esDic = c => (c + 1) % 12 === 11;
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
function cicloDe(s) {
  const [y, m, d] = s.split('-').map(Number), t = y * 12 + m - 1;
  return d >= ultimoDe(t).getDate() ? t : t - 1;
}
function rango(c) {
  const ini = ultimoDe(c), prox = ultimoDe(c + 1);
  const fin = new Date(prox.getFullYear(), prox.getMonth(), prox.getDate() - 1);
  return { ini: iso(ini), fin: iso(fin), prox: iso(prox), dias: diasEntre(iso(ini), iso(fin)) + 1 };
}
function fechaLarga(s) { const [y, m, d] = s.split('-').map(Number); return `${DOW[new Date(y, m - 1, d).getDay()]} ${d} ${MES_C[m - 1]}`; }
function fechaCorta(s) { const [, m, d] = s.split('-').map(Number); return `${d} ${MES_C[m - 1]}`; }

// ---------- Datos fijos ----------
const SOBRES_BASE = ['transporte', 'alimentacion', 'salidas'];
const FIJOS = ['diezmo', 'familia', 'otros'];
const NOMBRE = { diezmo: 'Diezmo', familia: 'Familia', otros: 'Otros', transporte: 'Transporte', alimentacion: 'Alimentación', salidas: 'Salidas y cenas', navidad: 'Navidad', sueldo: 'Sueldo', extra: 'Ingreso extra', libre: 'Sin asignar', usar: 'La usé' };
const CUENTAS = ['Cuenta sueldo', 'Efectivo', 'Cuenta ahorro'];
const SERIES = ['var(--accent)', 'var(--save-bar)', 'var(--muted)', 'var(--warn)', 'var(--ok)'];
const TIPOS_AHORRO = ['ahorro', 'traspaso', 'retiro', 'ajuste'];
const TIPO_TXT = { ingreso: 'Ingreso', gasto: 'Gasto', ahorro: 'Ahorro', traspaso: 'Movido entre metas', retiro: 'Usado de una meta', ajuste: 'Cuadre con el banco' };

// Lo que trajo de su Excel; se usa al empezar y se puede cambiar en Plan y Metas.
export const PLAN_EXCEL = { sueldo: 1750, diezmoPct: 10, familia: 200, otros: 12, transporte: 73.6, alimentacion: 100, salidas: 150, navidad: 240 };
export const PERSONAS_EXCEL = ['Mamá', 'Papá', 'Hermano(a) 1', 'Hermano(a) 2', 'Hermano(a) 3', 'Hermano(a) 4', 'Sobrina', 'Cuñado'];

// ---------- Estado ----------
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let store = null, root = null, opts = {};
let app, head, view, sheet, doneEl, toastEl, tabs = [];
const S = { tab: 'inicio', filtro: 'todos', sheet: null, cVista: null, animNext: false, flipNext: false };
let QA = null, PD = null, GF = null, MV = null, CQ = null;
let lastDone = null, toastUndo = null, toastTimer = null, lastCount = null, closeTimer = null, enterTimer = null, saveTimer = null;
let H, C0, R0; // hoy, ciclo actual y su rango; se recalculan en cada pintada

const P = () => store.state.config.plan;
const personas = () => store.state.config.personas || [];
const goals = () => store.state.goals.filter(g => !g.borrada).sort((a, b) => (a.orden || 0) - (b.orden || 0));
const goalById = id => store.state.goals.find(g => g.id === id);
const movs = () => store.state.movs;
const nombreCat = c => NOMBRE[c] || (goalById(c) || {}).nombre || 'Meta';
const ctx = () => { H = hoyISO(); C0 = cicloDe(H); R0 = rango(C0); };

// ---------- Cálculos ----------
const enCiclo = (c = C0) => { const r = c === C0 ? R0 : rango(c); return movs().filter(m => m.fecha >= r.ini && m.fecha <= r.fin); };
const suma = arr => arr.reduce((a, m) => a + m.monto, 0);
const ingresosCiclo = (c = C0) => suma(enCiclo(c).filter(m => m.tipo === 'ingreso'));
const sueldoEn = c => enCiclo(c).some(m => m.tipo === 'ingreso' && m.cat === 'sueldo');
const diezmoPlan = () => r2(P().sueldo * P().diezmoPct / 100);
const sobres = (c = C0) => [...SOBRES_BASE, ...(esDic(c) ? ['navidad'] : [])];
const tope = (cat, c = C0) => cat === 'diezmo' ? r2((ingresosCiclo(c) || P().sueldo) * P().diezmoPct / 100)
  : cat === 'navidad' ? (esDic(c) ? P().navidad : 0) : (P()[cat] || 0);
const gastado = (cat, c = C0) => suma(enCiclo(c).filter(m => m.tipo === 'gasto' && m.cat === cat));
const ahorradoCiclo = (c = C0) => suma(enCiclo(c).filter(m => m.tipo === 'ahorro' && !m.inicial));
const gastosPlan = dic => diezmoPlan() + P().familia + P().otros + P().transporte + P().alimentacion + P().salidas + (dic ? P().navidad : 0);
const ahorroPlan = dic => r2(P().sueldo - gastosPlan(dic));
// El saldo de una meta sale de sus movimientos: aportes, traspasos, usos y cuadres
function saldoMeta(id) {
  let s = 0;
  for (const m of movs()) {
    if (m.tipo === 'ahorro' && m.cat === id) s += m.monto;
    else if (m.tipo === 'traspaso') { if (m.cat === id) s += m.monto; if (m.desde === id) s -= m.monto; }
    else if (m.tipo === 'retiro' && m.cat === id) s -= m.monto;
    else if (m.tipo === 'ajuste' && m.cat === id) s += m.monto;
  }
  return r2(s);
}
const totalAhorro = () => r2(goals().reduce((a, g) => a + saldoMeta(g.id), 0) + saldoMeta('libre'));
const sumAportes = list => r2((list || goals()).reduce((a, g) => a + (g.aporte || 0), 0));
const idxHoy = () => Math.max(0, diasEntre(R0.ini, H));
const fuentesAhorro = excl => [{ id: 'libre', n: 'Sin asignar', v: saldoMeta('libre') }, ...goals().filter(g => g.id !== excl).map(g => ({ id: g.id, n: g.nombre, v: saldoMeta(g.id) }))].filter(f => f.v > 0.005);
const limNavidad = () => diasEntre(R0.ini, `${Math.floor((C0 + 1) / 12)}-12-24`) + 1;

function ritmo(cat) {
  const t = tope(cat), g = gastado(cat), pct = t > 0 ? g / t : (g > 0 ? 2 : 0);
  const tiempo = Math.min(1, (idxHoy() + 1) / (cat === 'navidad' ? limNavidad() : R0.dias));
  if (g > t + 0.005) return { k: 'bad', txt: 'Te pasaste' };
  if (pct > tiempo + 0.15) return { k: 'warn', txt: 'Vas rápido' };
  return { k: 'ok', txt: g === 0 ? 'Sin usar' : 'Bien' };
}
// Reparto de un sueldo entre metas: aporte en orden; lo que sobra va a la siguiente que falte.
function repartirCiclo(avail, sal, list) {
  list = list || goals();
  const out = {}; let pool = avail;
  list.forEach(g => { const need = Math.max(0, g.meta - sal[g.id]); const give = Math.min(g.aporte || 0, need, pool); out[g.id] = give; pool -= give; });
  list.forEach(g => { const need = Math.max(0, g.meta - sal[g.id] - out[g.id]); const give = Math.min(need, pool); out[g.id] += give; pool -= give; });
  Object.keys(out).forEach(k => (out[k] = r2(out[k])));
  out.libre = r2(pool);
  return out;
}
// Simula los próximos sueldos; res[id] = cuántos sueldos faltan (k), -1 si ya está completa, null si no llega
function proyectar(list, adj) {
  list = list || goals(); adj = adj || {};
  const sal = {}; list.forEach(g => (sal[g.id] = saldoMeta(g.id) + (adj[g.id] || 0)));
  const res = {}; list.forEach(g => (res[g.id] = sal[g.id] >= g.meta - 0.005 ? -1 : null));
  // No se cuentan los sueldos ya registrados (su ahorro ya está en el saldo) ni el de este ciclo si ya casi termina
  const saltar = k => k < 3 && (sueldoEn(C0 + k) || (k === 0 && diasEntre(H, R0.prox) <= 5));
  let k0 = 0; while (saltar(k0)) k0++;
  for (let k = k0; k < k0 + 120; k++) {
    if (list.every(g => res[g.id] !== null)) break;
    if (saltar(k)) continue;
    const a = ahorroPlan(esDic(C0 + k));
    if (a > 0) { const out = repartirCiclo(a, sal, list); list.forEach(g => (sal[g.id] += out[g.id])); }
    list.forEach(g => { if (res[g.id] === null && sal[g.id] >= g.meta - 0.005) res[g.id] = k; });
  }
  return { res, k0 };
}
const cuando = r => r === -1 ? 'completa' : r === null ? 'no llega con este plan' : 'lista a ' + finDe(C0 + r);
function estadoPara(g, r, k0, saldo) {
  if (!g.para) return null;
  const lastK = absDe(g.para) - 1 - C0, mes = mesTxt(g.para);
  if (r === -1 || (r !== null && r <= lastK)) return { ok: true, txt: `Llegas a tiempo para ${mes}` };
  const n = lastK - k0 + 1, falta = Math.max(0, g.meta - saldo);
  if (n <= 0) return { ok: false, txt: `No llega para ${mes}: ya no quedan sueldos antes` };
  return { ok: false, txt: `Para ${mes} necesitas ${money(falta / n)} por sueldo` };
}

// ---------- Guardar ----------
const errGuardar = e => { console.error(e); toast('No se pudo guardar. Revisa tu conexión e inténtalo otra vez.'); };
const aplicar = ops => { store.aplicar(ops).catch(errGuardar); };
const opMov = m => { const id = m.id || nuevoId(); return { col: 'movs', op: 'set', id, data: { ...m, id: undefined, creado: Date.now() } }; };
function addMovs(lista) { const ops = lista.map(opMov); aplicar(ops); return ops.map(o => o.id); }
const addMov = m => addMovs([m])[0];
const borrarMovs = ids => aplicar(ids.map(id => ({ col: 'movs', op: 'del', id })));
function guardarConfigLuego() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.guardarConfig({ plan: { ...P() }, personas: [...personas()] }).catch(errGuardar), 600);
}

const ICON = {
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  alert: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  left: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="M15.5 15.5h.01"/></svg>',
  chip: '<svg viewBox="0 0 36 28" width="34" height="26" aria-hidden="true"><rect x=".75" y=".75" width="34.5" height="26.5" rx="5" fill="rgba(255,240,200,.38)" stroke="rgba(60,40,5,.45)" stroke-width="1.2"/><path d="M12 1v26M24 1v26M1 10h11M24 10h11M1 18h11M24 18h11M12 14h12" stroke="rgba(60,40,5,.4)" stroke-width="1.1" fill="none"/></svg>'
};
const tarjetaTop = `<div class="gc-top"><span class="gc-brand">MIS LUCAS</span>${ICON.chip}</div>`;

// ---------- Modo claro / oscuro ----------
const mqDark = matchMedia('(prefers-color-scheme: dark)');
export function aplicarModo(modo) {
  const m = modo === 'light' || modo === 'dark' ? modo : (mqDark.matches ? 'dark' : 'light');
  document.documentElement.dataset.mode = m;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = m === 'dark' ? '#0C0A09' : '#F5F5F4';
}
mqDark.addEventListener?.('change', () => aplicarModo(store?.state?.config?.modo || 'auto'));

// ---------- Pantallas de entrada ----------
export function mostrarCargando(r) {
  r.innerHTML = `<div class="screen entrada cargando"><div class="entrada-in"><section class="gold-card" aria-label="Cargando">${tarjetaTop}<p class="lbl">Cargando tus lucas…</p></section></div></div>`;
}
export function mostrarLogin(r, { configurado, onEntrar, onLocal, error }) {
  r.innerHTML = `<div class="screen entrada"><div class="entrada-in">
    <section class="gold-card" aria-hidden="true">${tarjetaTop}<p class="lbl">Tu plata</p><p class="pd-t">de sueldo a sueldo</p></section>
    <h1>Mis <span>Lucas</span></h1>
    <p class="lead">Anota tus gastos en segundos, reparte tu sueldo apenas llega y junta para tus metas.</p>
    ${configurado
      ? `<button type="button" class="btn" id="btn-google">Entrar con Google</button>`
      : `<p class="nota-box"><b>Falta conectar Firebase.</b> Sigue el paso 3 del archivo LEEME.md. Mientras tanto puedes probar la app aquí; los datos se guardan solo en este navegador.</p>
         <button type="button" class="btn" id="btn-local">Probar en este navegador</button>`}
    ${error ? `<p class="preview bad">${esc(error)}</p>` : ''}
  </div></div>`;
  r.querySelector('#btn-google')?.addEventListener('click', onEntrar);
  r.querySelector('#btn-local')?.addEventListener('click', onLocal);
}
export function mostrarSetup(r, st, onListo) {
  r.innerHTML = `<div class="screen entrada"><div class="entrada-in">
    <h1>Empecemos</h1>
    <p class="lead">Cargo el plan de tu Excel. Todo se puede cambiar después en Plan y Metas.</p>
    <div class="field"><label for="su-sueldo">Tu sueldo neto</label><div class="pre"><span>S/</span><input id="su-sueldo" class="num" inputmode="decimal" autocomplete="off" value="${PLAN_EXCEL.sueldo}"></div></div>
    <div class="field"><label for="su-ahorro">¿Cuánto tienes ahorrado hoy?</label><div class="pre"><span>S/</span><input id="su-ahorro" class="num" inputmode="decimal" autocomplete="off" value="1232.84"></div><span class="fhint">Entra a tu fondo de emergencia.</span></div>
    <p class="nota-box">Diezmo 10%, familia S/ 200, transporte S/ 73.60, otros S/ 12, salidas S/ 150, alimentación S/ 100 y Navidad S/ 240 para 8 personas. Metas: <b>Fondo de emergencia</b> (S/ 3,000, S/ 600 por sueldo) y <b>Viaje a Brasil</b> (S/ 5,000, S/ 439.40 por sueldo, para junio 2027).</p>
    <button type="button" class="btn" id="su-excel">Empezar con mis datos</button>
    <button type="button" class="btn ghost" id="su-blanco">Empezar en blanco</button>
  </div></div>`;
  const leer = id => parseNum(r.querySelector(id).value);
  const empezar = conExcel => {
    const sueldo = leer('#su-sueldo') || 0, ahorro = conExcel ? leer('#su-ahorro') : 0, hoy = hoyISO();
    const plan = conExcel ? { ...PLAN_EXCEL, sueldo } : { sueldo, diezmoPct: 10, familia: 0, otros: 0, transporte: 0, alimentacion: 0, salidas: 0, navidad: 0 };
    const metas = [], movsIni = [];
    if (conExcel) {
      const e = nuevoId();
      metas.push({ id: e, nombre: 'Fondo de emergencia', meta: 3000, aporte: 600, para: '', protegida: true, orden: 1, borrada: false });
      metas.push({ id: nuevoId(), nombre: 'Viaje a Brasil', meta: 5000, aporte: 439.40, para: '2027-06', protegida: false, orden: 2, borrada: false });
      if (ahorro > 0) movsIni.push({ id: nuevoId(), fecha: hoy, tipo: 'ahorro', cat: e, nota: 'Ahorro que ya tenías', monto: r2(ahorro), cuenta: 'Cuenta ahorro', inicial: true, creado: Date.now() });
    }
    st.inicializar({ config: { plan, personas: conExcel ? PERSONAS_EXCEL : [], modo: 'auto', creado: Date.now() }, metas, movs: movsIni })
      .catch(e => console.error(e));
    onListo();
  };
  r.querySelector('#su-excel').addEventListener('click', () => empezar(true));
  r.querySelector('#su-blanco').addEventListener('click', () => empezar(false));
}

// ---------- La app ----------
export function montarApp(r, st, o) {
  root = r; store = st; opts = o || {};
  S.tab = 'inicio'; S.cVista = null; lastCount = null;
  root.innerHTML = `<div class="screen" id="app">
    <header class="app-head" id="head"></header>
    <main class="app-main" id="view"></main>
    <nav class="tabbar" aria-label="Secciones">
      <button type="button" class="tab" data-tab="inicio"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/></svg>Inicio</button>
      <button type="button" class="tab" data-tab="movimientos"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="17.5" r="1.2" fill="currentColor" stroke="none"/></svg>Movimientos</button>
      <button type="button" class="fab" data-act="qa" aria-label="Anotar un movimiento"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
      <button type="button" class="tab" data-tab="metas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>Metas</button>
      <button type="button" class="tab" data-tab="plan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>Plan</button>
    </nav>
    <div class="sheet" id="sheet" hidden></div>
    <div class="done-ov" id="done" hidden></div>
    <div class="toast" id="toast" role="status" hidden></div>
  </div>`;
  app = root.querySelector('#app'); head = root.querySelector('#head'); view = root.querySelector('#view');
  sheet = root.querySelector('#sheet'); doneEl = root.querySelector('#done'); toastEl = root.querySelector('#toast');
  tabs = [...app.querySelectorAll('[data-tab]')];
  conectarEventos();
  // Recién creada la cuenta, los datos pueden tardar un instante en llegar
  if (store.state.config) { aplicarModo(store.state.config.modo || 'auto'); render(); }
  else view.innerHTML = '<p class="empty">Preparando tu cuenta…</p>';
  return { refrescar };
}
// Llega un cambio de la base de datos: repintar sin perder lo que estás escribiendo
let pend = false;
function refrescar() {
  if (!view || !store.state.config) return;
  if (pend) return; pend = true;
  requestAnimationFrame(() => { pend = false; aplicarModo(store.state.config.modo || 'auto'); render(); if (S.sheet) refrescarHoja(); });
}
function refrescarHoja() {
  const upd = { qa: updQA, pd: updPD, goal: updGoal, move: updMove, cuadre: updCuadre }[S.sheet];
  if (S.sheet === 'gifts') drawSheet(); else if (upd) upd();
}

// ---------- Vistas ----------
function headHTML() {
  const cv = S.cVista ?? C0;
  const T = {
    inicio: [etiqueta(C0), 'Hoy, ' + fechaLarga(H) + (H === R0.ini ? ' · día de pago' : '')],
    movimientos: ['Movimientos', etiqueta(cv)],
    metas: ['Metas', 'Para qué es cada sol que ahorras'],
    plan: ['Plan', 'Tu sueldo, tus topes y tu cuenta']
  }[S.tab];
  return `<div><p class="sub">${T[1]}</p><h2 class="disp">${T[0]}</h2></div>${store.local ? '<span class="demo-chip">Modo prueba</span>' : ''}`;
}
const byFechaDesc = (a, b) => b.fecha.localeCompare(a.fecha) || (b.creado || 0) - (a.creado || 0);
function mvRow(m, del) {
  const cat = nombreCat(m.cat);
  let kind, sign, titulo, sub, amt = m.monto, ini = cat.slice(0, 1);
  switch (m.tipo) {
    case 'ingreso': kind = 'in'; sign = '+ '; titulo = m.nota || cat; sub = cat + ' · ' + m.cuenta; break;
    case 'ahorro': kind = 'sv'; sign = '→ '; titulo = m.nota || cat; sub = 'A ' + cat + ' · ' + m.cuenta; break;
    case 'traspaso': kind = 'mv2'; sign = '⇄ '; ini = '⇄'; titulo = m.nota || `${nombreCat(m.desde)} → ${cat}`; sub = `De ${nombreCat(m.desde)} a ${cat} · no sale del banco`; break;
    case 'retiro': kind = 'out'; sign = '− '; titulo = m.nota || 'Usaste de ' + cat; sub = `Salió de ${cat} · Cuenta ahorro`; break;
    case 'ajuste': kind = 'mv2'; sign = m.monto < 0 ? '− ' : '+ '; amt = Math.abs(m.monto); ini = '⇄'; titulo = 'Cuadre con el banco'; sub = 'Ajuste en Sin asignar'; break;
    default: kind = FIJOS.includes(m.cat) ? 'fx' : 'ex'; sign = '− '; titulo = m.nota || cat; sub = cat + ' · ' + m.cuenta;
  }
  if (!del) sub += ' · ' + fechaCorta(m.fecha);
  return `<div class="mv${del ? ' del' : ''}"><span class="ava ${kind}" aria-hidden="true">${esc(ini)}</span>
    <div class="mv-b"><div class="t">${esc(titulo)}</div><div class="s">${esc(sub)}</div></div>
    <span class="a ${kind}">${sign}${money(amt)}</span>${del ? `<button type="button" class="delb" data-del="${m.id}" aria-label="Borrar ${esc(titulo)}">${ICON.x}</button>` : ''}</div>`;
}
function sobreRow(c) {
  const t = tope(c), g = gastado(c), rt = ritmo(c), q = t - g;
  const hoyPct = Math.min(100, (idxHoy() + 1) / (c === 'navidad' ? limNavidad() : R0.dias) * 100);
  return `<button type="button" class="sobre" data-sobre="${c}">
    <span class="n">${NOMBRE[c]}</span>
    <span class="r">${money(q)}<small>${q < 0 ? 'de más' : 'quedan'}</small></span>
    <span class="d">${money(g)} de ${money(t)}${c === 'navidad' ? ' · hasta el 24' : ''}</span>
    <span class="pill ${rt.k}">${rt.txt}</span>
    <span class="track"><i class="${rt.k}" style="width:${pctw(g, t)}%"></i><span class="today" style="left:${hoyPct}%"></span></span>
  </button>`;
}

function vInicio() {
  const llego = sueldoEn(C0), pr = proyectar(), SB = sobres();
  const totS = SB.reduce((a, c) => a + tope(c), 0);
  const quedaS = SB.reduce((a, c) => a + Math.max(0, tope(c) - gastado(c)), 0);
  const ahPlan = ahorroPlan(esDic(C0)), ahHecho = ahorradoCiclo(), ahOk = ahHecho >= ahPlan - 0.005;
  const pagados = FIJOS.filter(c => gastado(c) >= tope(c) - 0.005).length;
  const faltan = diasEntre(H, R0.prox);
  let h = '';
  if (llego) {
    h += `<section class="gold-card" aria-label="Resumen del ciclo">${tarjetaTop}
      <p class="lbl">Te queda para gastar</p>
      <p class="big"><small>S/</small><span data-count="${r2(quedaS)}">${num(quedaS)}</span></p>
      <p class="meta">de ${money(totS)} en tus sobres hasta el próximo sueldo</p>
    </section>`;
  } else if (sueldoEn(C0 + 1)) {
    h += `<section class="gold-card" aria-label="Sueldo listo">${tarjetaTop}
      <p class="lbl">Sueldo de ${mesNombre(C0 + 1 + 1)} listo</p>
      <p class="pd-t">Ya está repartido. Tu nuevo ciclo empieza el ${fechaCorta(R0.prox)}.</p>
    </section>`;
  } else {
    h += `<section class="gold-card alto" aria-label="Sueldo pendiente">${tarjetaTop}
      <p class="lbl">${H === R0.ini ? 'Hoy es día de pago' : 'Sueldo pendiente'}</p>
      <p class="pd-t">Cuando veas el depósito, toca el botón y la app reparte tu sueldo.</p>
      <ul class="pd-list"><li><span>Diezmo</span><b>${money(diezmoPlan())}</b></li><li><span>Familia</span><b>${money(P().familia)}</b></li><li><span>A tus metas</span><b>${money(ahPlan)}</b></li></ul>
      <button type="button" class="btn inv" data-act="payday">Ya me pagaron</button>
    </section>`;
  }
  // Si el ciclo actual ya casi termina y el próximo sueldo está repartido, no hay nada que pagar aquí
  const soloEspera = !llego && sueldoEn(C0 + 1);
  if (!soloEspera) h += `<div class="tiles">
    <div class="tile ${ahOk ? 'is-ok' : ''}"><span class="tl">Ahorro de este sueldo</span><b>${money(ahHecho)}</b><span class="ts">${ahOk ? 'Separado completo' : 'Falta ' + money(ahPlan - ahHecho)}</span></div>
    <div class="tile ${pagados === FIJOS.length ? 'is-ok' : ''}"><span class="tl">Compromisos</span><b>${pagados} de ${FIJOS.length}</b><span class="ts">${pagados === FIJOS.length ? 'Todo pagado' : 'Toca uno para pagarlo'}</span></div>
  </div>`;
  h += `<section class="sec"><div class="sec-h"><h3>Sobres</h3><span class="hint">La línea marca hoy</span></div>
    <div class="card rows">${SB.map(sobreRow).join('')}</div></section>`;
  if (!soloEspera) h += `<section class="sec"><div class="sec-h"><h3>Compromisos</h3></div><div class="comp">${FIJOS.map(c => {
    const ok = gastado(c) >= tope(c) - 0.005;
    return `<button type="button" class="cchip ${ok ? 'pagado' : ''}" data-fijo="${c}" ${ok ? 'aria-disabled="true"' : ''}>${ok ? ICON.check : '<span class="ring" aria-hidden="true"></span>'}<span>${NOMBRE[c]}</span><b>${money(tope(c))}</b></button>`;
  }).join('')}</div></section>`;
  const gs = goals();
  h += `<section class="sec"><div class="sec-h"><h3>Metas</h3><button type="button" class="link" data-go="metas">Ver metas</button></div>`;
  h += gs.length ? `<div class="card rows">${gs.slice(0, 3).map((g, i) => {
    const s = saldoMeta(g.id);
    return `<div class="mm"><div class="mm-top"><span>${esc(g.nombre)}</span><span class="r">${Math.round(pctw(s, g.meta))}%</span></div>
      <span class="track"><i style="width:${pctw(s, g.meta)}%;background:${SERIES[i % SERIES.length]}"></i></span>
      <span class="d">${money(s)} de ${money(g.meta)} · ${cuando(pr.res[g.id])}</span></div>`;
  }).join('')}</div>` : `<button type="button" class="add-goal" data-act="gnew">+ Crea tu primera meta</button>`;
  h += `</section>`;
  const ult = [...enCiclo()].sort(byFechaDesc).slice(0, 4);
  h += `<section class="sec"><div class="sec-h"><h3>Últimos movimientos</h3><button type="button" class="link" data-go="movimientos">Ver todos</button></div>
    ${ult.length ? `<div class="card rows">${ult.map(m => mvRow(m, false)).join('')}</div>` : `<p class="empty">Aún no hay movimientos en este ciclo. Toca + para anotar el primero.</p>`}</section>`;
  if (llego && faltan <= 5 && !sueldoEn(C0 + 1)) h += `<button type="button" class="btn" data-act="payday-next">Ya me pagaron el sueldo de fin de mes</button>`;
  if (llego) h += `<button type="button" class="btn ghost" data-act="extra">Llegó plata extra (gratificación, bono)</button>`;
  return h;
}

function vMovs() {
  const cv = S.cVista ?? C0, r = rango(cv), ms = enCiclo(cv);
  const ent = suma(ms.filter(m => m.tipo === 'ingreso')), sal = suma(ms.filter(m => m.tipo === 'gasto')), aho = suma(ms.filter(m => m.tipo === 'ahorro' && !m.inicial));
  const F = { todos: 'Todos', gasto: 'Gastos', ingreso: 'Ingresos', ahorro: 'Ahorro' };
  const list = ms.filter(m => S.filtro === 'todos' || m.tipo === S.filtro || (S.filtro === 'ahorro' && TIPOS_AHORRO.includes(m.tipo))).sort(byFechaDesc);
  const groups = {};
  list.forEach(m => { (groups[m.fecha] = groups[m.fecha] || []).push(m); });
  let h = `<div class="cyc"><button type="button" class="mini-btn" data-cyc="-1" aria-label="Ciclo anterior">${ICON.left}</button>
    <div><b>${etiqueta(cv)}</b><span>Del ${fechaCorta(r.ini)} al ${fechaCorta(r.fin)}</span></div>
    <button type="button" class="mini-btn" data-cyc="1" aria-label="Ciclo siguiente" ${cv >= C0 + 1 ? 'disabled' : ''}>${ICON.right}</button></div>`;
  h += `<div class="tiles three">
    <div class="tile"><span class="tl">Entró</span><b class="in">${money(ent)}</b></div>
    <div class="tile"><span class="tl">Gastaste</span><b>${money(sal)}</b></div>
    <div class="tile"><span class="tl">Ahorraste</span><b class="sv">${money(aho)}</b></div></div>`;
  h += `<div class="chips" role="group" aria-label="Filtrar movimientos">${Object.entries(F).map(([k, v]) => `<button type="button" class="chip" data-filtro="${k}" aria-pressed="${S.filtro === k}">${v}</button>`).join('')}</div>`;
  h += list.length ? Object.entries(groups).map(([f, arr]) => {
    const g = suma(arr.filter(m => m.tipo === 'gasto'));
    return `<section class="sec"><div class="sec-h"><h3>${fechaLarga(f)}</h3>${g > 0 ? `<span class="hint">${money(g)} en gastos</span>` : ''}</div><div class="card rows">${arr.map(m => mvRow(m, true)).join('')}</div></section>`;
  }).join('') : `<p class="empty">No hay movimientos con este filtro en este ciclo.</p>`;
  return h;
}

function vMetas() {
  const { res, k0 } = proyectar(), gs = goals();
  const tot = totalAhorro(), libre = saldoMeta('libre');
  const parts = [...gs.map((g, i) => ({ n: g.nombre, v: saldoMeta(g.id), c: SERIES[i % SERIES.length] })), { n: 'Sin asignar', v: libre, c: 'var(--line)' }];
  const ah = ahorroPlan(false), sinA = r2(ah - sumAportes());
  let h = `<section class="card acct">
    <div class="acct-top"><div><p class="lbl">Tu cuenta de ahorro</p><p class="ac-big numf">${money(tot)}</p></div><span class="pill">Según la app</span></div>
    <div class="alloc" aria-hidden="true">${parts.filter(p => p.v > 0.005).map(p => `<i style="width:${pctw(p.v, tot)}%;background:${p.c}"></i>`).join('')}</div>
    <div class="legend">${parts.map(p => `<div><span class="dot" style="background:${p.c}"></span><span>${esc(p.n)}</span><b>${money(p.v)}</b></div>`).join('')}</div>
    ${libre < -0.005 ? `<p class="ac-note warn">Faltan ${money(-libre)} en tu banco para cubrir tus metas. Revisa si te faltó anotar algo o mueve plata entre metas.</p>` : ''}
    <p class="ac-note">Es una sola cuenta en tu banco. Las metas son apartados: la app lleva la cuenta de qué parte es para cada cosa.</p>
    <div class="acct-btns"><button type="button" class="btn ghost sm" data-act="mover">Mover plata</button><button type="button" class="btn ghost sm" data-act="cuadrar">Cuadrar con mi banco</button></div>
  </section>`;
  if (gs.length) h += `<section class="card plan-mini"><p class="lbl">De cada sueldo separas ${money(ah)}</p>
    <p class="g-info">${gs.map(g => `<b>${money(g.aporte)}</b> a ${esc(g.nombre)}`).join(' · ')}${sinA > 0.005 ? ` · <b>${money(sinA)}</b> sin asignar` : ''}</p>
    ${sinA < -0.005 ? `<p class="ac-note warn">Tus aportes suman ${money(-sinA)} más de lo que ahorras. La última meta recibirá menos.</p>` : ''}
    ${sinA > 0.005 ? `<p class="ac-note">Lo que no asignas va a la primera meta que falte completar.</p>` : ''}</section>`;
  h += `<section class="sec"><div class="sec-h"><h3>Tus metas</h3><span class="hint">El orden es la prioridad</span></div>`;
  h += gs.map((g, i) => {
    const s = saldoMeta(g.id), p = pctw(s, g.meta), c = SERIES[i % SERIES.length], st = estadoPara(g, res[g.id], k0, s);
    return `<article class="card goal">
      <div class="g-top"><span class="g-num" style="background:color-mix(in srgb, ${c} 18%, transparent);color:${c}">${i + 1}</span>
        <span class="g-name"><span>${esc(g.nombre)}</span>${g.protegida ? `<span class="g-lock" title="No se usa para gastos">${ICON.lock}</span>` : ''}</span>
        <button type="button" class="link" data-gedit="${g.id}">Editar</button></div>
      <div class="g-amt"><b class="numf">${money(s)}</b><span>de ${money(g.meta)} · ${Math.round(p)}%</span></div>
      <span class="track lg"><i style="width:${p}%;background:${c}"></i></span>
      <p class="g-info">Le pones <b>${money(g.aporte)}</b> por sueldo · ${cuando(res[g.id])}</p>
      ${st ? `<p class="g-when ${st.ok ? 'ok' : 'late'}">${st.ok ? ICON.check : ICON.alert}<span>${st.txt}</span></p>` : ''}
      <div class="g-move"><button type="button" class="mini-btn" data-gup="${g.id}" aria-label="Subir ${esc(g.nombre)} en la lista" ${i === 0 ? 'disabled' : ''}>${ICON.up}</button><button type="button" class="mini-btn" data-gdown="${g.id}" aria-label="Bajar ${esc(g.nombre)} en la lista" ${i === gs.length - 1 ? 'disabled' : ''}>${ICON.down}</button></div>
    </article>`;
  }).join('');
  h += `<button type="button" class="add-goal" data-act="gnew">+ Nueva meta</button></section>`;
  h += `<section class="sec"><div class="sec-h"><h3>Cómo se reparte cada sueldo</h3></div><ul class="notes">
    <li>Cada meta recibe su aporte, en el orden de la lista.</li>
    <li>Si una meta ya está completa, lo suyo pasa a la siguiente.</li>
    <li>Si un mes ahorras menos, como en diciembre, la última de la lista recibe menos.</li></ul></section>`;
  return h;
}

function vPlan() {
  const ah = ahorroPlan(false), n = personas().length;
  const CAMPOS = [
    ['sueldo', 'Sueldo neto', 'Lo que te depositan a fin de mes'],
    ['diezmoPct', 'Diezmo', ''],
    ['familia', 'Apoyo a la familia', ''],
    ['otros', 'Otros', ''],
    ['transporte', 'Transporte', ''],
    ['alimentacion', 'Alimentación', 'Desayunos, cenas y snacks que pagas tú. El almuerzo de casa no cuenta.'],
    ['salidas', 'Salidas y cenas', 'Es un tope, no una obligación'],
    ['navidad', 'Navidad', `Solo en el ciclo de diciembre${n ? ` · ${money(P().navidad / n)} por persona` : ''}`]
  ];
  let h = `<section class="soft-card"><p class="lbl">Ahorro por sueldo</p><p class="big"><small>S/</small>${num(ah)}</p>
    <p class="meta">${P().sueldo > 0 ? Math.round(ah / P().sueldo * 100) : 0}% de tu sueldo · en el ciclo de diciembre, ${money(ahorroPlan(true))} por los regalos</p></section>`;
  h += `<section class="card pay-card"><span class="pay-ico">${ICON.cal}</span><div><b>Te pagan a fin de mes</b><span>El sueldo del último día de cada mes paga el mes siguiente. Cada ciclo va de un sueldo al siguiente, no del 1 al 31.</span></div></section>`;
  h += `<section class="sec"><div class="sec-h"><h3>Tu sueldo y tus topes</h3><span class="hint">Edita y todo se recalcula</span></div><div class="card rows">${CAMPOS.map(([k, l, hint]) => `
    <div class="frow"><div class="fl"><label for="p-${k}">${l}</label>${hint ? `<span>${hint}</span>` : ''}</div>
    <div class="fin">${k === 'diezmoPct' ? '' : '<span>S/</span>'}<input id="p-${k}" data-p="${k}" class="num sm" inputmode="decimal" autocomplete="off" value="${P()[k]}">${k === 'diezmoPct' ? `<span>% · ${money(diezmoPlan())}</span>` : ''}</div></div>`).join('')}</div></section>`;
  let tg = 0, ta = 0;
  const filas = Array.from({ length: 6 }, (_, k) => {
    const c = C0 + k, g = gastosPlan(esDic(c)), a = ahorroPlan(esDic(c)); tg += g; ta += a;
    return `<tr><td>${cap(mesNombre(c + 1))}<small>sueldo del ${ultimoDe(c).getDate()} ${MES_C[c % 12]}</small></td><td>${money(g)}</td><td class="sv">${money(a)}</td></tr>`;
  }).join('');
  h += `<section class="sec"><div class="sec-h"><h3>Próximos seis sueldos</h3></div><div class="card tbl-wrap"><table class="tbl">
    <thead><tr><th>Ciclo</th><th>Gastos</th><th>Ahorro</th></tr></thead>
    <tbody>${filas}<tr class="tot"><td>Total</td><td>${money(tg)}</td><td class="sv">${money(ta)}</td></tr></tbody></table></div></section>`;
  h += `<section class="sec"><div class="sec-h"><h3>Regalos de Navidad</h3></div><div class="card box-pad">
    <div class="field"><label for="p-personas">Personas, separadas por coma</label><textarea id="p-personas" class="num" rows="2" autocomplete="off">${esc(personas().join(', '))}</textarea>
    <span class="fhint">${n} ${n === 1 ? 'persona' : 'personas'}</span></div></div></section>`;
  const modo = store.state.config.modo || 'auto';
  h += `<section class="sec"><div class="sec-h"><h3>Apariencia</h3></div><div class="seg" role="group" aria-label="Apariencia">
    ${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, v]) => `<button type="button" data-modo="${k}" aria-pressed="${modo === k}">${v}</button>`).join('')}</div></section>`;
  h += `<section class="sec"><div class="sec-h"><h3>Tu cuenta</h3></div><div class="card box-pad">
    <p class="g-info">${store.local ? 'Modo prueba: los datos se guardan solo en este navegador.' : `Entraste como <b>${esc(opts.email || '')}</b>. Tus datos se guardan en tu cuenta y se sincronizan entre tus equipos.`}</p>
    <button type="button" class="btn ghost sm" data-act="csv">Descargar mis movimientos (Excel)</button>
    <button type="button" class="btn ghost sm" data-act="salir">${store.local ? 'Salir del modo prueba' : 'Cerrar sesión'}</button></div></section>`;
  h += `<section class="sec"><div class="sec-h"><h3>Reglas de tu Excel</h3></div><ul class="notes">
    <li>El sueldo cuenta desde que está depositado, no antes.</li>
    <li>El fondo de emergencia no se usa para vacaciones. El viaje se llena con aportes nuevos.</li>
    <li>El almuerzo que llevas de casa no es gasto tuyo. No lo anotes.</li></ul></section>`;
  return h;
}

function render() {
  ctx();
  const a = document.activeElement;
  const keep = a && a.id && view.contains(a) ? { id: a.id, val: a.value, pos: a.selectionStart } : null;
  head.innerHTML = headHTML();
  view.innerHTML = { inicio: vInicio, movimientos: vMovs, metas: vMetas, plan: vPlan }[S.tab]();
  tabs.forEach(t => t.setAttribute('aria-current', t.dataset.tab === S.tab ? 'page' : 'false'));
  if (S.animNext && !reduce) {
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
    [...view.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 8)));
    clearTimeout(enterTimer); enterTimer = setTimeout(() => view.classList.remove('enter'), 1300);
  }
  S.animNext = false;
  // La vuelta se da cuando ya aparece el resumen nuevo (los datos pueden llegar un instante después)
  const card = view.querySelector('.gold-card');
  if (S.flipNext && card && card.querySelector('[data-count]')) { if (!reduce) card.classList.add('flip'); S.flipNext = false; }
  runCount();
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el) { el.value = keep.val; el.focus({ preventScroll: true }); try { el.setSelectionRange(keep.pos, keep.pos); } catch (_) { /* no aplica */ } }
  }
}
// El monto de la tarjeta sube o baja contando
function runCount() {
  const el = view.querySelector('[data-count]'); if (!el) return;
  const to = +el.dataset.count, from = (lastCount === null || reduce) ? to : lastCount;
  lastCount = to;
  if (Math.abs(from - to) < 0.005) return;
  el.textContent = num(from);
  const t0 = performance.now(), dur = 900;
  const step = now => {
    if (!el.isConnected) return;
    const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    el.textContent = num(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const go = tab => { S.tab = tab; S.animNext = true; if (tab === 'movimientos') S.cVista = null; render(); view.scrollTop = 0; };

// ---------- Hojas ----------
const catsPara = t => t === 'gasto' ? [...sobres(), ...FIJOS] : t === 'ingreso' ? ['sueldo', 'extra'] : [...goals().map(g => g.id), 'libre'];
function openQA(pref) {
  pref = pref || {};
  QA = { tipo: pref.tipo || 'gasto', cat: pref.cat || 'salidas', monto: pref.monto != null ? String(pref.monto) : '', nota: pref.nota || '', cuenta: pref.cuenta || 'Cuenta sueldo', dia: H };
  openSheet('qa');
}
function sQA() {
  const T = { gasto: 'Gasto', ingreso: 'Ingreso', ahorro: 'Ahorro' };
  return `<div class="grab"></div>
    <div class="sh-h"><h3 class="disp">Anotar</h3><button type="button" class="x" data-act="close" aria-label="Cerrar">${ICON.x}</button></div>
    <div class="seg" role="group" aria-label="Tipo de movimiento">${Object.entries(T).map(([k, v]) => `<button type="button" data-qa-tipo="${k}" aria-pressed="${QA.tipo === k}">${v}</button>`).join('')}</div>
    <label class="amt" for="qa-monto"><span>S/</span><input id="qa-monto" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(QA.monto)}" data-autofocus></label>
    <div class="field"><span class="flabel">${QA.tipo === 'ahorro' ? '¿A qué meta?' : QA.tipo === 'ingreso' ? '¿Qué entró?' : '¿De qué sobre?'}</span>
      <div class="chips">${catsPara(QA.tipo).map(c => `<button type="button" class="chip" data-qa-cat="${c}" aria-pressed="${QA.cat === c}">${esc(nombreCat(c))}</button>`).join('')}</div></div>
    <p class="preview" id="qa-prev" aria-live="polite"></p>
    <div class="field"><label for="qa-nota">Nota</label><input id="qa-nota" class="num" type="text" placeholder="¿En qué fue? (opcional)" autocomplete="off" value="${esc(QA.nota)}"></div>
    <div class="field"><span class="flabel">Cuenta</span><div class="chips">${CUENTAS.map(c => `<button type="button" class="chip sm" data-qa-cuenta="${c}" aria-pressed="${QA.cuenta === c}">${c}</button>`).join('')}</div></div>
    <div class="field"><label for="qa-dia">Día</label><input id="qa-dia" class="num" type="date" value="${QA.dia}" max="${R0.fin}"></div>
    <button type="button" class="btn" data-act="qa-save" id="qa-save">Guardar</button>`;
}
function updQA() {
  const m = parseNum(QA.monto), prev = sheet.querySelector('#qa-prev'), btn = sheet.querySelector('#qa-save');
  if (!prev) return;
  let t = '', k = '';
  if (QA.tipo === 'gasto') {
    const tp = tope(QA.cat), g = gastado(QA.cat), q = tp - g, des = q - m;
    if (sobres().includes(QA.cat)) {
      t = `En ${NOMBRE[QA.cat]} te quedan ${money(Math.max(0, q))}.` + (m > 0 ? (des >= 0 ? ` Después de este gasto: ${money(des)}.` : ` Te pasarías por ${money(-des)}.`) : '');
      k = m > 0 && des < 0 ? 'bad' : (m > 0 && des < tp * 0.15 ? 'warn' : '');
    } else t = `${NOMBRE[QA.cat]}: ${money(tp)} por sueldo. Ya anotaste ${money(g)}.`;
  } else if (QA.tipo === 'ahorro') {
    const s = saldoMeta(QA.cat), g = goalById(QA.cat);
    t = (g ? `${esc(g.nombre)}: ${money(s)} de ${money(g.meta)}.` + (m > 0 ? ` Con esto llegas a ${Math.round(pctw(s + m, g.meta))}%.` : '') : `Sin asignar: ${money(s)}.`) + ' Recuerda transferirlo a tu cuenta de ahorro en tu banco.';
  } else {
    t = `Si es tu sueldo o una gratificación, usa <button type="button" class="inline" data-act="${QA.cat === 'sueldo' ? 'payday' : 'extra'}">Repartir</button> para separar el diezmo y las metas de una vez.`;
  }
  prev.innerHTML = t; prev.className = 'preview ' + k;
  btn.textContent = m > 0 ? `Guardar ${QA.tipo} de ${money(m)}` : 'Escribe el monto';
  btn.disabled = !(m > 0);
}
function saveQA() {
  const m = parseNum(QA.monto); if (!(m > 0)) return;
  const id = addMov({ fecha: QA.dia || H, tipo: QA.tipo, cat: QA.cat, nota: QA.nota.trim(), monto: r2(m), cuenta: QA.cuenta });
  const tipo = QA.tipo;
  closeSheet();
  toast(`${cap(tipo)} de ${money(m)} guardado`, () => borrarMovs([id]));
}

// Sueldo o plata extra
function openPD(tipo, ciclo) {
  const desdeQA = S.sheet === 'qa' && QA && parseNum(QA.monto) > 0 ? QA.monto : null;
  // Si ya registraste el de este ciclo, o faltan 5 días o menos para fin de mes, el sueldo es para el mes que viene
  const siguiente = sueldoEn(C0) || diasEntre(H, R0.prox) <= 5;
  PD = { tipo, monto: desdeQA || (tipo === 'sueldo' ? String(P().sueldo) : ''), ciclo: ciclo ?? (siguiente ? C0 + 1 : C0) };
  openSheet('pd');
}
function calcPD() {
  const m = parseNum(PD.monto), diezmo = r2(m * P().diezmoPct / 100);
  const familia = PD.tipo === 'sueldo' ? P().familia : 0;
  const gastos = PD.tipo === 'sueldo' ? r2(P().otros + P().transporte + P().alimentacion + P().salidas + (esDic(PD.ciclo) ? P().navidad : 0)) : 0;
  const libre = r2(m - diezmo - familia - gastos), ahorro = Math.max(0, libre);
  const sal = {}; goals().forEach(g => (sal[g.id] = saldoMeta(g.id)));
  return { m, diezmo, familia, ahorro, corto: Math.max(0, -libre), out: repartirCiclo(ahorro, sal) };
}
function repartoTxt(out) {
  const p = goals().filter(g => out[g.id] > 0.005).map(g => g.nombre + ' ' + money(out[g.id]));
  if (out.libre > 0.005) p.push('Sin asignar ' + money(out.libre));
  return p.length ? p.join(' · ') : 'Nada esta vez';
}
function sPD() {
  return `<div class="grab"></div>
    <div class="sh-h"><h3 class="disp">Llegó plata</h3><button type="button" class="x" data-act="close" aria-label="Cerrar">${ICON.x}</button></div>
    <div class="seg" role="group" aria-label="¿Qué llegó?"><button type="button" data-pd-tipo="sueldo" aria-pressed="${PD.tipo === 'sueldo'}">Sueldo</button><button type="button" data-pd-tipo="extra" aria-pressed="${PD.tipo === 'extra'}">Gratificación o extra</button></div>
    ${PD.tipo === 'sueldo' ? `<div class="field"><span class="flabel">¿Qué mes paga este sueldo?</span><div class="seg" role="group" aria-label="Mes que paga">${[C0, C0 + 1].map(c => `<button type="button" data-pd-ciclo="${c}" aria-pressed="${PD.ciclo === c}">${etiqueta(c)}</button>`).join('')}</div></div>` : ''}
    <label class="amt" for="pd-monto"><span>S/</span><input id="pd-monto" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(PD.monto)}" data-autofocus></label>
    <p class="sh-sub">${PD.tipo === 'sueldo' ? 'Primero separas, después gastas. Así se reparte:' : 'Plata extra: separas el diezmo y el resto va completo a tus metas.'}</p>
    <div id="pd-split" style="display:grid;gap:10px"></div>
    <button type="button" class="btn" data-act="pd-save" id="pd-save">Registrar el reparto</button>`;
}
function updPD() {
  const el = sheet.querySelector('#pd-split'); if (!el) return;
  const c = calcPD();
  const steps = [['Separa el diezmo', `${P().diezmoPct}% de lo que llegó`, c.diezmo]];
  if (PD.tipo === 'sueldo') steps.push(['Dale a la familia', 'Compromiso de cada sueldo', c.familia]);
  steps.push(['Pásalo a tu cuenta de ahorro', repartoTxt(c.out), c.ahorro]);
  el.innerHTML = `<ol class="steps">${steps.map(([a, b, v]) => `<li><div><span class="st-t">${a}</span><span class="st-s">${esc(b)}</span></div><span class="st-v">${money(v)}</span></li>`).join('')}</ol>
    ${PD.tipo === 'sueldo' ? `<div class="rest"><span>Queda para tus gastos hasta el próximo sueldo</span><b>${money(Math.max(0, c.m - c.diezmo - c.familia - c.ahorro))}</b></div>` : ''}
    ${c.corto > 0.005 ? `<p class="preview bad">Este monto no alcanza para todo el plan. Faltan ${money(c.corto)} para tus sobres, así que esta vez no hay ahorro.</p>` : ''}`;
  sheet.querySelector('#pd-save').disabled = !(c.m > 0);
}
function savePD() {
  const c = calcPD(); if (!(c.m > 0)) return;
  const tipo = PD.tipo;
  // Si el sueldo es para el ciclo que viene (te pagaron antes de fin de mes), se anota en su día de pago
  const d = tipo === 'sueldo' && PD.ciclo > C0 ? rango(PD.ciclo).ini : H;
  const lista = [{ fecha: d, tipo: 'ingreso', cat: tipo === 'sueldo' ? 'sueldo' : 'extra', nota: tipo === 'sueldo' ? 'Sueldo' : 'Gratificación o extra', monto: c.m, cuenta: 'Cuenta sueldo' }];
  if (c.diezmo > 0) lista.push({ fecha: d, tipo: 'gasto', cat: 'diezmo', nota: 'Diezmo', monto: c.diezmo, cuenta: 'Efectivo' });
  if (c.familia > 0) lista.push({ fecha: d, tipo: 'gasto', cat: 'familia', nota: 'Apoyo a la casa', monto: c.familia, cuenta: 'Cuenta sueldo' });
  goals().forEach(g => { if (c.out[g.id] > 0.005) lista.push({ fecha: d, tipo: 'ahorro', cat: g.id, nota: 'Págate primero', monto: c.out[g.id], cuenta: 'Cuenta ahorro' }); });
  if (c.out.libre > 0.005) lista.push({ fecha: d, tipo: 'ahorro', cat: 'libre', nota: 'Págate primero', monto: c.out.libre, cuenta: 'Cuenta ahorro' });
  const esteCiclo = !(tipo === 'sueldo' && PD.ciclo > C0);
  closeSheet(); S.tab = 'inicio';
  if (esteCiclo) { S.flipNext = true; if (tipo === 'sueldo') lastCount = 0; }
  const ids = addMovs(lista);
  render(); view.scrollTop = 0;
  showDone(c, ids, tipo);
}
function showDone(c, ids, tipo) {
  const items = [['Separa el diezmo', c.diezmo, ''], ['Dale a la familia', c.familia, ''], ['Transfiere a tu cuenta de ahorro', c.ahorro, repartoTxt(c.out)]].filter(x => x[1] > 0.005);
  doneEl.innerHTML = `<div class="done-card" role="dialog" aria-modal="true" aria-label="Reparto registrado">
    <svg class="ck" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="none" stroke="currentColor" stroke-width="3"/><path d="M17 29l7.5 7.5L39 21" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <h3 class="disp">${tipo === 'sueldo' ? 'Sueldo repartido' : 'Plata extra repartida'}</h3>
    <p class="sh-sub">La app ya lo anotó. Ahora hazlo de verdad en tu banco:</p>
    <ol class="todo">${items.map((x, i) => `<li style="--i:${i}"><div><span class="st-t">${x[0]}</span>${x[2] ? `<span class="st-s">${esc(x[2])}</span>` : ''}</div><b>${money(x[1])}</b></li>`).join('')}</ol>
    <button type="button" class="btn" data-act="done-ok">Listo, ya lo hice</button>
    <button type="button" class="link" data-act="done-undo">Deshacer el reparto</button></div>`;
  doneEl.hidden = false; lastDone = ids;
}

function sGifts() {
  const ps = personas(), tp = ps.length ? r2(P().navidad / ps.length) : 0, g = gastado('navidad');
  return `<div class="grab"></div>
    <div class="sh-h"><h3 class="disp">Regalos de Navidad</h3><button type="button" class="x" data-act="close" aria-label="Cerrar">${ICON.x}</button></div>
    <p class="sh-sub">${ps.length ? `Tope de ${money(tp)} por persona · ` : ''}llevas ${money(g)} de ${money(P().navidad)}</p>
    ${ps.length ? `<div class="card rows">${ps.map((q, i) => {
      const m = enCiclo().find(x => x.regalo === q);
      if (m) {
        const over = r2(m.monto - tp);
        return `<div class="gift comprado"><span class="gk">${ICON.check}</span><span class="gn">${esc(q)}</span><span class="gv">${money(m.monto)}${over > 0 ? ` <span class="pill bad">+${money(over)}</span>` : ''}</span></div>`;
      }
      return `<div class="gift"><span class="gk ring" aria-hidden="true"></span><label class="gn" for="g-${i}">${esc(q)}</label><span class="gin"><input id="g-${i}" class="num sm" inputmode="decimal" autocomplete="off" placeholder="${tp.toFixed(2)}"><button type="button" class="chip sm" data-gift="${i}">Comprado</button></span></div>`;
    }).join('')}</div>` : `<p class="empty">Agrega las personas en Plan → Regalos de Navidad.</p>`}
    <p class="fhint">Al marcar un regalo se anota como gasto en el sobre de Navidad.</p>`;
}

// Metas: crear y editar
function openGoal(id) {
  const g = id ? goalById(id) : null;
  const libreAporte = Math.max(0, r2(ahorroPlan(false) - sumAportes()));
  const f = fuentesAhorro(null);
  GF = g ? { id: g.id, nombre: g.nombre, meta: String(g.meta), aporte: String(g.aporte), para: g.para || '', protegida: !!g.protegida, confirmDel: false }
    : { id: null, nombre: '', meta: '', aporte: libreAporte > 0 ? String(libreAporte) : '', para: '', protegida: false, confirmDel: false, inicio: 'cero', desde: f.length ? f[0].id : 'libre', monto0: '' };
  openSheet('goal');
}
const gfAsGoal = () => ({ id: GF.id || '__new', nombre: GF.nombre.trim(), meta: parseNum(GF.meta), aporte: parseNum(GF.aporte), para: GF.para, protegida: GF.protegida });
function sGoal() {
  const nuevo = !GF.id, fuentes = fuentesAhorro(GF.id);
  const opc = Array.from({ length: 36 }, (_, i) => ymDe(C0 + 1 + i));
  let h = `<div class="grab"></div>
    <div class="sh-h"><h3 class="disp">${nuevo ? 'Nueva meta' : 'Editar meta'}</h3><button type="button" class="x" data-act="close" aria-label="Cerrar">${ICON.x}</button></div>
    <div class="field"><label for="gf-nombre">Nombre</label><input id="gf-nombre" class="num" type="text" autocomplete="off" placeholder="Ej.: Viaje a Europa, laptop, moto" value="${esc(GF.nombre)}" ${nuevo ? 'data-autofocus' : ''}></div>
    <div class="field"><label for="gf-meta">¿Cuánto necesitas juntar?</label><div class="pre"><span>S/</span><input id="gf-meta" class="num" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(GF.meta)}"></div></div>`;
  if (nuevo) {
    h += `<div class="field"><span class="flabel">¿Con cuánto empiezas?</span>
      <div class="seg" role="group" aria-label="Con cuánto empiezas"><button type="button" data-gf-inicio="cero" aria-pressed="${GF.inicio === 'cero'}">De cero</button><button type="button" data-gf-inicio="ahorro" aria-pressed="${GF.inicio === 'ahorro'}" ${fuentes.length ? '' : 'disabled'}>Con plata que ya ahorré</button></div>
      ${GF.inicio === 'ahorro'
        ? `<span class="flabel" style="margin-top:6px">¿De dónde la sacas?</span>
           <div class="chips">${fuentes.map(f => `<button type="button" class="chip sm" data-gf-desde="${f.id}" aria-pressed="${GF.desde === f.id}">${esc(f.n)} · ${money(f.v)}</button>`).join('')}</div>
           <div class="pre"><span>S/</span><input id="gf-monto0" class="num" inputmode="decimal" autocomplete="off" placeholder="¿Cuánto pasas?" value="${esc(GF.monto0)}"></div>`
        : `<span class="fhint">Empieza en S/ 0 y crece con lo que le pongas de cada sueldo.</span>`}
    </div>`;
  } else {
    h += `<div class="have"><div><span class="flabel">Tiene ahorrado</span><b class="numf">${money(saldoMeta(GF.id))}</b></div>
      <div class="have-btns"><button type="button" class="chip sm" data-act="mv-in">Pasarle plata</button><button type="button" class="chip sm" data-act="mv-out">Usé plata</button></div></div>`;
  }
  h += `<div class="field"><label for="gf-aporte">¿Cuánto le pones de cada sueldo?</label><div class="pre"><span>S/</span><input id="gf-aporte" class="num" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(GF.aporte)}"></div><span class="fhint" id="gf-hint"></span></div>
    <div class="field"><label for="gf-para">¿Para cuándo? (opcional)</label><select id="gf-para" class="num"><option value="">Sin fecha</option>${opc.map(v => `<option value="${v}" ${GF.para === v ? 'selected' : ''}>${mesTxt(v)}</option>`).join('')}</select></div>
    <label class="check" for="gf-prot"><input type="checkbox" id="gf-prot" ${GF.protegida ? 'checked' : ''}><span>Es un fondo de emergencia: no se usa para gastos ni viajes</span></label>
    <p class="preview" id="gf-prev" aria-live="polite"></p>
    <button type="button" class="btn" data-act="gsave" id="gf-save">${nuevo ? 'Crear meta' : 'Guardar cambios'}</button>
    ${nuevo ? '' : `<button type="button" class="btn danger" data-act="gdel" id="gf-del">Eliminar meta</button>`}`;
  return h;
}
function updGoal() {
  const p = sheet.querySelector('#gf-prev'); if (!p) return;
  const t = gfAsGoal(), nuevo = !GF.id;
  const list = nuevo ? [...goals(), t] : goals().map(g => g.id === GF.id ? t : g);
  const libreAporte = r2(ahorroPlan(false) - sumAportes(goals().filter(g => g.id !== GF.id)));
  sheet.querySelector('#gf-hint').textContent = libreAporte > 0.005 ? `De tu ahorro por sueldo te quedan ${money(libreAporte)} sin asignar.` : `Tus otras metas ya usan todo tu ahorro por sueldo (${money(ahorroPlan(false))}). Esta recibirá lo que sobre cuando se completen.`;
  if (GF.confirmDel) return;
  const adj = {}; let m0 = 0, err = '', antes = '';
  if (nuevo && GF.inicio === 'ahorro') {
    m0 = parseNum(GF.monto0); const sv = saldoMeta(GF.desde);
    if (m0 > sv + 0.005) err = `En ${nombreCat(GF.desde)} solo hay ${money(sv)}.`;
    else if (m0 > 0) { adj[GF.desde] = -m0; adj[t.id] = m0; }
  }
  let txt = '', k = '';
  if (err) { txt = err; k = 'bad'; }
  else if (!(t.meta > 0)) txt = 'Escribe cuánto necesitas juntar.';
  else {
    const { res, k0 } = proyectar(list, adj), r = res[t.id];
    const saldoT = nuevo ? (adj[t.id] || 0) : saldoMeta(t.id);
    txt = r === -1 ? 'Ya tienes el monto completo.' : r === null ? 'Con este plan no llega. Súbele el aporte o muévela más arriba en la lista.' : `Lista a ${finDe(C0 + r)}.`;
    const st = estadoPara(t, r, k0, saldoT);
    if (st) { txt += ' ' + st.txt + '.'; if (!st.ok) k = 'warn'; }
    if (m0 > 0 && GF.desde !== 'libre') {
      const src = goalById(GF.desde), base = proyectar().res[GF.desde];
      antes = ` ${src.nombre} queda con ${money(saldoMeta(GF.desde) - m0)}`;
      if (res[GF.desde] !== base) antes += ` y ahora estaría ${cuando(res[GF.desde])} (antes: ${cuando(base)})`;
      antes += '.';
      if (src.protegida) { antes += ' Ojo: estás sacando de tu fondo de emergencia.'; k = 'warn'; }
    }
    if (m0 > 0) txt = `Pasas ${money(m0)} de ${nombreCat(GF.desde)}. No sale plata del banco.${antes} ` + txt;
  }
  p.textContent = txt; p.className = 'preview ' + k;
  sheet.querySelector('#gf-save').disabled = !(t.nombre && t.meta > 0) || !!err;
}
function saveGoal() {
  const t = gfAsGoal(); if (!(t.nombre && t.meta > 0)) return;
  const nuevo = !GF.id;
  const datos = { nombre: t.nombre, meta: r2(t.meta), aporte: r2(t.aporte), para: t.para || '', protegida: !!t.protegida };
  if (nuevo) {
    const id = nuevoId(), orden = Math.max(0, ...store.state.goals.map(g => g.orden || 0)) + 1;
    const ops = [{ col: 'metas', op: 'set', id, data: { ...datos, orden, borrada: false, creado: Date.now() } }];
    const m0 = GF.inicio === 'ahorro' ? parseNum(GF.monto0) : 0;
    if (m0 > 0 && m0 <= saldoMeta(GF.desde) + 0.005) ops.push(opMov({ fecha: H, tipo: 'traspaso', cat: id, desde: GF.desde, nota: 'Para empezar ' + t.nombre, monto: r2(m0), cuenta: 'Cuenta ahorro' }));
    aplicar(ops);
  } else aplicar([{ col: 'metas', op: 'upd', id: GF.id, data: datos }]);
  closeSheet(); go('metas');
  toast(nuevo ? 'Meta creada' : 'Meta guardada');
}
function delGoal() {
  const s = saldoMeta(GF.id);
  if (!GF.confirmDel) {
    GF.confirmDel = true;
    sheet.querySelector('#gf-del').textContent = 'Toca otra vez para eliminar';
    const p = sheet.querySelector('#gf-prev'); p.className = 'preview bad';
    p.textContent = s > 0 ? `Sus ${money(s)} pasan a «Sin asignar». No se pierde nada.` : 'La meta se borra de la lista.';
    return;
  }
  const g = goalById(GF.id), ops = [{ col: 'metas', op: 'upd', id: g.id, data: { borrada: true } }];
  let movId = null;
  if (s > 0.005) { const o = opMov({ fecha: H, tipo: 'traspaso', cat: 'libre', desde: g.id, nota: `Meta «${g.nombre}» eliminada`, monto: s, cuenta: 'Cuenta ahorro' }); movId = o.id; ops.push(o); }
  aplicar(ops);
  closeSheet();
  toast('Meta eliminada', () => {
    const back = [{ col: 'metas', op: 'upd', id: g.id, data: { borrada: false } }];
    if (movId) back.push({ col: 'movs', op: 'del', id: movId });
    aplicar(back);
  });
}

// Mover plata entre apartados, o registrar que la usaste
const destinos = desde => [...goals().filter(g => g.id !== desde).map(g => g.id), ...(desde !== 'libre' ? ['libre'] : []), 'usar'];
function openMove(pref) {
  const f = fuentesAhorro(null);
  MV = { desde: pref.desde || (f[0] && f[0].id) || 'libre', hacia: pref.hacia || '', monto: '', nota: '' };
  if (!destinos(MV.desde).includes(MV.hacia)) MV.hacia = destinos(MV.desde)[0];
  openSheet('move');
}
function sMove() {
  const srcs = [{ id: 'libre' }, ...goals().map(g => ({ id: g.id }))].map(s => ({ id: s.id, v: saldoMeta(s.id) })).filter(s => s.v > 0.005 || s.id === MV.desde);
  return `<div class="grab"></div>
    <div class="sh-h"><h3 class="disp">Mover plata</h3><button type="button" class="x" data-act="close" aria-label="Cerrar">${ICON.x}</button></div>
    <p class="sh-sub">Todo pasa dentro de tu cuenta de ahorro, salvo «La usé», que sí saca plata del banco.</p>
    <div class="field"><span class="flabel">Desde</span><div class="chips">${srcs.map(s => `<button type="button" class="chip sm" data-mv-desde="${s.id}" aria-pressed="${MV.desde === s.id}">${esc(nombreCat(s.id))} · ${money(s.v)}</button>`).join('')}</div></div>
    <div class="field"><span class="flabel">Hacia</span><div class="chips">${destinos(MV.desde).map(d => `<button type="button" class="chip sm" data-mv-hacia="${d}" aria-pressed="${MV.hacia === d}">${d === 'usar' ? 'La usé (sale del banco)' : esc(nombreCat(d))}</button>`).join('')}</div></div>
    <label class="amt" for="mv-monto"><span>S/</span><input id="mv-monto" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(MV.monto)}" data-autofocus></label>
    <div class="field"><label for="mv-nota">Nota</label><input id="mv-nota" class="num" type="text" autocomplete="off" placeholder="¿Para qué? (opcional)" value="${esc(MV.nota)}"></div>
    <p class="preview" id="mv-prev" aria-live="polite"></p>
    <button type="button" class="btn" data-act="mv-save" id="mv-save">Mover</button>`;
}
function updMove() {
  const p = sheet.querySelector('#mv-prev'), b = sheet.querySelector('#mv-save'); if (!p) return;
  const m = parseNum(MV.monto), sv = saldoMeta(MV.desde), from = nombreCat(MV.desde), g = goalById(MV.desde);
  let t = '', k = '';
  if (m > sv + 0.005) { t = `En ${from} solo hay ${money(sv)}.`; k = 'bad'; }
  else if (MV.hacia === 'usar') {
    t = `Sale de tu cuenta de ahorro. ${from} queda con ${money(sv - m)}.`;
    if (g && g.protegida) { t += ' Es tu fondo de emergencia: úsalo solo para emergencias.'; k = 'warn'; }
  } else t = `No sale plata del banco. ${from} queda con ${money(sv - m)} y ${nombreCat(MV.hacia)} sube a ${money(saldoMeta(MV.hacia) + m)}.`;
  p.textContent = m > 0 ? t : 'Escribe cuánto quieres mover.'; p.className = 'preview ' + (m > 0 ? k : '');
  b.textContent = m > 0 ? (MV.hacia === 'usar' ? `Registrar que usé ${money(m)}` : `Mover ${money(m)}`) : 'Escribe el monto';
  b.disabled = !(m > 0) || m > sv + 0.005;
}
function saveMove() {
  const m = parseNum(MV.monto), sv = saldoMeta(MV.desde); if (!(m > 0) || m > sv + 0.005) return;
  const nota = MV.nota.trim(), usar = MV.hacia === 'usar';
  const id = addMov(usar
    ? { fecha: H, tipo: 'retiro', cat: MV.desde, nota: nota || 'Usaste de ' + nombreCat(MV.desde), monto: r2(m), cuenta: 'Cuenta ahorro' }
    : { fecha: H, tipo: 'traspaso', cat: MV.hacia, desde: MV.desde, nota, monto: r2(m), cuenta: 'Cuenta ahorro' });
  closeSheet(); if (S.tab !== 'metas') go('metas');
  toast(usar ? `Uso de ${money(m)} registrado` : `${money(m)} movidos`, () => borrarMovs([id]));
}

// Cuadre con el banco
function sCuadre() {
  return `<div class="grab"></div>
    <div class="sh-h"><h3 class="disp">Cuadrar con mi banco</h3><button type="button" class="x" data-act="close" aria-label="Cerrar">${ICON.x}</button></div>
    <p class="sh-sub">Según la app, tu cuenta de ahorro tiene <b>${money(totalAhorro())}</b>.</p>
    <div class="field"><label for="cq-banco">¿Cuánto dice tu banco hoy?</label><div class="pre"><span>S/</span><input id="cq-banco" class="num" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(CQ.banco)}" data-autofocus></div></div>
    <p class="preview" id="cq-prev" aria-live="polite"></p>
    <button type="button" class="btn" data-act="cq-save" id="cq-save">Guardar cuadre</button>`;
}
function updCuadre() {
  const p = sheet.querySelector('#cq-prev'), b = sheet.querySelector('#cq-save'); if (!p) return;
  if (!String(CQ.banco).trim()) { p.textContent = 'Abre la app de tu banco y escribe el saldo de tu cuenta de ahorro.'; p.className = 'preview'; b.disabled = true; return; }
  const diff = r2(parseNum(CQ.banco) - totalAhorro());
  b.disabled = false;
  if (Math.abs(diff) < 0.005) { p.textContent = 'Cuadra exacto. Todo en orden.'; p.className = 'preview'; }
  else if (diff > 0) { p.textContent = `Hay ${money(diff)} de más en el banco. Se suman a «Sin asignar».`; p.className = 'preview'; }
  else { p.textContent = `Faltan ${money(-diff)} en el banco. Se restan de «Sin asignar». Revisa si sacaste plata y no la anotaste.`; p.className = 'preview warn'; }
}
function saveCuadre() {
  if (!String(CQ.banco).trim()) return;
  const diff = r2(parseNum(CQ.banco) - totalAhorro());
  closeSheet();
  if (Math.abs(diff) < 0.005) { toast('Todo cuadra'); return; }
  const id = addMov({ fecha: H, tipo: 'ajuste', cat: 'libre', nota: 'Cuadre con el banco', monto: diff, cuenta: 'Cuenta ahorro' });
  toast('Cuadre guardado', () => borrarMovs([id]));
}

function openSheet(kind) {
  clearTimeout(closeTimer); sheet.classList.remove('closing');
  S.sheet = kind; drawSheet(); sheet.hidden = false;
  const f = sheet.querySelector('[data-autofocus]');
  // Enfoca el primer campo, salvo que ya estés escribiendo en otro
  if (f) setTimeout(() => { if (!sheet.contains(document.activeElement)) try { f.focus({ preventScroll: true }); } catch (_) { /* nada */ } }, 60);
}
function drawSheet() {
  const label = { qa: 'Anotar un movimiento', pd: 'Repartir lo que llegó', gifts: 'Regalos de Navidad', goal: 'Meta', move: 'Mover plata', cuadre: 'Cuadrar con mi banco' }[S.sheet];
  sheet.innerHTML = `<button type="button" class="scrim" data-act="close" aria-label="Cerrar" tabindex="-1"></button><div class="panel" role="dialog" aria-modal="true" aria-label="${label}">${{ qa: sQA, pd: sPD, gifts: sGifts, goal: sGoal, move: sMove, cuadre: sCuadre }[S.sheet]()}</div>`;
  const upd = { qa: updQA, pd: updPD, goal: updGoal, move: updMove, cuadre: updCuadre }[S.sheet];
  if (upd) upd();
}
function closeSheet(instant) {
  if (!S.sheet) return;
  S.sheet = null;
  if (instant || reduce) { sheet.hidden = true; sheet.innerHTML = ''; sheet.classList.remove('closing'); return; }
  sheet.classList.add('closing');
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => { sheet.hidden = true; sheet.innerHTML = ''; sheet.classList.remove('closing'); }, 190);
}
function toast(msg, undo) {
  toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-act="undo">Deshacer</button>' : ''}`;
  toastEl.hidden = false; toastUndo = undo || null;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; toastUndo = null; }, 5000);
}
function setPressed(b) { b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }
function moveGoal(id, dir) {
  const gs = goals(), i = gs.findIndex(g => g.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= gs.length) return;
  // Reasigna el orden de todas para evitar empates
  const nuevo = [...gs];[nuevo[i], nuevo[j]] = [nuevo[j], nuevo[i]];
  aplicar(nuevo.map((g, k) => ({ col: 'metas', op: 'upd', id: g.id, data: { orden: k + 1 } })));
}
function keepInputs() {
  if (S.sheet === 'qa') { QA.monto = sheet.querySelector('#qa-monto').value; QA.nota = sheet.querySelector('#qa-nota').value; }
  if (S.sheet === 'move') { MV.monto = sheet.querySelector('#mv-monto').value; MV.nota = sheet.querySelector('#mv-nota').value; }
  if (S.sheet === 'pd') PD.monto = sheet.querySelector('#pd-monto').value;
}
function exportarCSV() {
  const filas = [['Fecha', 'Tipo', 'Sobre o meta', 'Desde', 'Nota', 'Monto (S/)', 'Cuenta']];
  [...movs()].sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach(m =>
    filas.push([m.fecha, TIPO_TXT[m.tipo] || m.tipo, nombreCat(m.cat), m.desde ? nombreCat(m.desde) : '', m.nota || '', String(m.monto), m.cuenta || '']));
  const csv = '﻿' + filas.map(f => f.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = `mis-lucas-${H}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ---------- Eventos ----------
function conectarEventos() {
  const ACT = {
    qa: () => openQA(),
    payday: () => openPD('sueldo'),
    'payday-next': () => openPD('sueldo', C0 + 1),
    extra: () => openPD('extra'),
    gnew: () => openGoal(null),
    gsave: saveGoal,
    gdel: delGoal,
    mover: () => openMove({}),
    cuadrar: () => { CQ = { banco: '' }; openSheet('cuadre'); },
    'mv-in': () => { const id = GF.id, f = fuentesAhorro(id); openMove({ hacia: id, desde: f.length ? f[0].id : 'libre' }); },
    'mv-out': () => openMove({ desde: GF.id, hacia: 'usar' }),
    'mv-save': saveMove,
    'cq-save': saveCuadre,
    close: () => closeSheet(),
    'qa-save': saveQA,
    'pd-save': savePD,
    'done-ok': () => { doneEl.hidden = true; doneEl.innerHTML = ''; lastDone = null; },
    'done-undo': () => { if (lastDone) { borrarMovs(lastDone); lastCount = null; } doneEl.hidden = true; doneEl.innerHTML = ''; lastDone = null; toast('Reparto deshecho'); },
    undo: () => { if (toastUndo) { const u = toastUndo; toastUndo = null; toastEl.hidden = true; lastCount = null; u(); } },
    csv: exportarCSV,
    salir: () => opts.onSalir && opts.onSalir()
  };

  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !app.contains(b) || b.disabled) return;
    const d = b.dataset;
    if (d.tab) { closeSheet(true); go(d.tab); return; }
    if (d.go) { go(d.go); return; }
    if (d.act) { if (ACT[d.act]) ACT[d.act](b); return; }
    if (d.sobre) { if (d.sobre === 'navidad') openSheet('gifts'); else openQA({ cat: d.sobre }); return; }
    if (d.fijo) {
      if (b.getAttribute('aria-disabled') === 'true') return;
      const c = d.fijo;
      openQA({ cat: c, monto: r2(tope(c) - gastado(c)), nota: c === 'familia' ? 'Apoyo a la casa' : NOMBRE[c], cuenta: c === 'diezmo' ? 'Efectivo' : 'Cuenta sueldo' });
      return;
    }
    if (d.filtro) { S.filtro = d.filtro; render(); return; }
    if (d.cyc) { S.cVista = (S.cVista ?? C0) + Number(d.cyc); S.animNext = true; render(); return; }
    if (d.modo) { store.guardarConfig({ modo: d.modo }).catch(errGuardar); store.state.config.modo = d.modo; aplicarModo(d.modo); render(); return; }
    if (d.del) {
      const m = movs().find(x => x.id === d.del); if (!m) return;
      borrarMovs([m.id]); lastCount = null;
      toast('Movimiento borrado', () => aplicar([{ col: 'movs', op: 'set', id: m.id, data: m }]));
      return;
    }
    if (d.gedit) { openGoal(d.gedit); return; }
    if (d.gup) { moveGoal(d.gup, -1); return; }
    if (d.gdown) { moveGoal(d.gdown, 1); return; }
    if (d.gfInicio) { GF.inicio = d.gfInicio; drawSheet(); return; }
    if (d.gfDesde) { GF.desde = d.gfDesde; setPressed(b); updGoal(); return; }
    if (d.mvDesde) { keepInputs(); MV.desde = d.mvDesde; if (!destinos(MV.desde).includes(MV.hacia)) MV.hacia = destinos(MV.desde)[0]; drawSheet(); return; }
    if (d.mvHacia) { MV.hacia = d.mvHacia; setPressed(b); updMove(); return; }
    if (d.qaTipo) {
      keepInputs(); QA.tipo = d.qaTipo;
      const cs = catsPara(QA.tipo); if (!cs.includes(QA.cat)) QA.cat = cs[0];
      QA.cuenta = QA.tipo === 'ahorro' ? 'Cuenta ahorro' : 'Cuenta sueldo';
      drawSheet(); return;
    }
    if (d.qaCat) { QA.cat = d.qaCat; setPressed(b); updQA(); return; }
    if (d.qaCuenta) { QA.cuenta = d.qaCuenta; setPressed(b); return; }
    if (d.pdTipo) { keepInputs(); PD.tipo = d.pdTipo; if (PD.tipo === 'sueldo' && !parseNum(PD.monto)) PD.monto = String(P().sueldo); drawSheet(); return; }
    if (d.pdCiclo) { keepInputs(); PD.ciclo = Number(d.pdCiclo); drawSheet(); return; }
    if (d.gift !== undefined) {
      const i = +d.gift, q = personas()[i], inp = sheet.querySelector('#g-' + i);
      const ps = personas().length || 1;
      const v = parseNum(inp && inp.value) || r2(P().navidad / ps);
      const id = addMov({ fecha: H, tipo: 'gasto', cat: 'navidad', nota: 'Regalo · ' + q, monto: r2(v), cuenta: 'Cuenta sueldo', regalo: q });
      toast(`Regalo de ${q} anotado`, () => borrarMovs([id]));
    }
  });
  app.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'qa-monto') { QA.monto = t.value; updQA(); }
    else if (t.id === 'qa-nota') { QA.nota = t.value; }
    else if (t.id === 'pd-monto') { PD.monto = t.value; updPD(); }
    else if (t.id === 'mv-monto') { MV.monto = t.value; updMove(); }
    else if (t.id === 'mv-nota') { MV.nota = t.value; }
    else if (t.id === 'cq-banco') { CQ.banco = t.value; updCuadre(); }
    else if (t.id && t.id.startsWith('gf-') && GF && t.type !== 'checkbox' && t.tagName !== 'SELECT') { GF[t.id.slice(3)] = t.value; updGoal(); }
    else if (t.id === 'p-personas') { store.state.config.personas = t.value.split(',').map(s => s.trim()).filter(Boolean); guardarConfigLuego(); render(); }
    else if (t.dataset.p) { P()[t.dataset.p] = parseNum(t.value); guardarConfigLuego(); render(); }
  });
  app.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'qa-dia') QA.dia = t.value || H;
    else if (t.id === 'gf-para') { GF.para = t.value; updGoal(); }
    else if (t.id === 'gf-prot') { GF.protegida = t.checked; }
  });
  app.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!doneEl.hidden) ACT['done-ok'](); else if (S.sheet) closeSheet(); return; }
    if (e.key === 'Enter') {
      const id = e.target.id;
      if (id === 'qa-monto' || id === 'qa-nota') { e.preventDefault(); saveQA(); }
      else if (id === 'pd-monto') { e.preventDefault(); savePD(); }
      else if (id === 'mv-monto' || id === 'mv-nota') { e.preventDefault(); saveMove(); }
      else if (id === 'cq-banco') { e.preventDefault(); saveCuadre(); }
    }
  });
  // La tarjeta se inclina y refleja la luz bajo el dedo o el mouse
  view.addEventListener('pointermove', e => {
    if (reduce) return;
    const c = e.target.closest('.gold-card'); if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg');
    c.style.setProperty('--rx', ((.5 - y) * 8).toFixed(2) + 'deg');
    c.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
    c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
  });
  view.addEventListener('pointerout', e => {
    const c = e.target.closest('.gold-card'); if (!c || c.contains(e.relatedTarget)) return;
    ['--rx', '--ry', '--mx', '--my'].forEach(p => c.style.removeProperty(p));
  });
  view.addEventListener('animationend', e => { if (e.animationName === 'flip') e.target.classList.remove('flip'); });
  // Si la app queda abierta y cambia el día, se actualiza al volver
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refrescar(); });
}
