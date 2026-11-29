// Dónde se guardan tus datos. Hay dos opciones con la misma forma de uso:
// - storeFirebase: en tu cuenta de Google (Firestore), sincronizado entre celular y compu.
// - storeLocal: solo en este navegador, para probar la app antes de conectar Firebase.
//
// Estructura:
//   usuarios/{uid}                 config: plan, personas, modo
//   usuarios/{uid}/movimientos/{id} fecha, tipo, cat, desde, nota, monto, cuenta, regalo, inicial, creado
//   usuarios/{uid}/metas/{id}       nombre, meta, aporte, para, protegida, orden, borrada
// El saldo de cada meta no se guarda: se calcula sumando sus movimientos.

import { doc, collection, onSnapshot, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';

export const nuevoId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

// Firestore no acepta campos undefined ni queremos guardar el id dentro del documento
const limpio = obj => {
  const o = {};
  for (const [k, v] of Object.entries(obj)) if (k !== 'id' && v !== undefined) o[k] = v;
  return o;
};

export function storeFirebase(uid, alCambiar, alFallar) {
  const st = { config: null, goals: [], movs: [], existe: null };
  const base = doc(db, 'usuarios', uid);
  const cMov = collection(db, 'usuarios', uid, 'movimientos');
  const cMet = collection(db, 'usuarios', uid, 'metas');
  const llego = { config: false, movs: false, metas: false };
  let resolver;
  const ready = new Promise(r => (resolver = r));
  const aviso = cual => {
    if (!llego[cual]) { llego[cual] = true; if (llego.config && llego.movs && llego.metas) resolver(); }
    alCambiar();
  };
  const error = e => { console.error(e); alFallar && alFallar(e); };
  const cancelar = [
    onSnapshot(base, s => { st.existe = s.exists(); st.config = s.exists() ? s.data() : null; aviso('config'); }, error),
    onSnapshot(cMov, q => { st.movs = q.docs.map(d => ({ id: d.id, ...d.data() })); aviso('movs'); }, error),
    onSnapshot(cMet, q => { st.goals = q.docs.map(d => ({ id: d.id, ...d.data() })); aviso('metas'); }, error)
  ];
  const ref = o => doc(o.col === 'movs' ? cMov : cMet, o.id);
  return {
    state: st,
    ready,
    local: false,
    inicializar({ config, metas, movs }) {
      const b = writeBatch(db);
      b.set(base, config);
      metas.forEach(g => b.set(doc(cMet, g.id), limpio(g)));
      movs.forEach(m => b.set(doc(cMov, m.id), limpio(m)));
      return b.commit();
    },
    guardarConfig(parcial) { return setDoc(base, parcial, { merge: true }); },
    // ops: [{ col: 'movs' | 'metas', op: 'set' | 'upd' | 'del', id, data }]
    aplicar(ops) {
      const b = writeBatch(db);
      ops.forEach(o => {
        if (o.op === 'set') b.set(ref(o), limpio(o.data));
        else if (o.op === 'upd') b.update(ref(o), limpio(o.data));
        else if (o.op === 'del') b.delete(ref(o));
      });
      return b.commit();
    },
    cerrar() { cancelar.forEach(c => c()); }
  };
}

export function storeLocal(alCambiar) {
  const KEY = 'mislucas-local-v1';
  let guardado = null;
  try { guardado = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* sin almacenamiento */ }
  const st = {
    config: guardado?.config || null,
    goals: guardado?.goals || [],
    movs: guardado?.movs || [],
    existe: !!guardado?.config
  };
  const guardar = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ config: st.config, goals: st.goals, movs: st.movs })); } catch (_) { /* lleno o bloqueado */ }
    alCambiar();
  };
  return {
    state: st,
    ready: Promise.resolve(),
    local: true,
    inicializar({ config, metas, movs }) {
      st.config = config; st.goals = metas; st.movs = movs; st.existe = true;
      guardar();
      return Promise.resolve();
    },
    guardarConfig(parcial) { st.config = { ...st.config, ...parcial }; guardar(); return Promise.resolve(); },
    aplicar(ops) {
      ops.forEach(o => {
        const arr = o.col === 'movs' ? st.movs : st.goals;
        const i = arr.findIndex(x => x.id === o.id);
        if (o.op === 'set') { const v = { ...limpio(o.data), id: o.id }; if (i >= 0) arr[i] = v; else arr.push(v); }
        else if (o.op === 'upd' && i >= 0) arr[i] = { ...arr[i], ...limpio(o.data) };
        else if (o.op === 'del' && i >= 0) arr.splice(i, 1);
      });
      guardar();
      return Promise.resolve();
    },
    cerrar() {}
  };
}
