// Solo el alfabeto latino (incluye á, é, ñ, ¿, ¡): la app pesa menos
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './estilos.css';
import { registerSW } from 'virtual:pwa-register';
import { configurado, auth, entrarConGoogle, salir, permitido, onAuthStateChanged, getRedirectResult } from './firebase.js';
import { storeFirebase, storeLocal } from './datos.js';
import { aplicarModo, mostrarCargando, mostrarLogin, mostrarSetup, montarApp } from './app.js';

// Deja la app instalable y que funcione sin señal; se actualiza sola cuando publicas una versión nueva
registerSW({ immediate: true });

const root = document.getElementById('root');
let store = null, vista = null, aviso = null;
aplicarModo('auto');

function abrir(st, opciones) {
  store = st;
  vista = null;
  mostrarCargando(root);
  st.ready.then(() => {
    const entrar = () => { vista = montarApp(root, st, opciones); };
    if (st.state.existe) entrar();
    else mostrarSetup(root, st, entrar);
  });
}
const alCambiar = () => vista && vista.refrescar();

function pedirLogin(error) {
  mostrarLogin(root, {
    configurado,
    error,
    onEntrar: () => entrarConGoogle().catch(e => pedirLogin('No se pudo entrar: ' + (e.code || e.message))),
    onLocal: () => {
      sessionStorage.setItem('mislucas-prueba', '1');
      abrir(storeLocal(alCambiar), { onSalir: () => { sessionStorage.removeItem('mislucas-prueba'); vista = null; pedirLogin(); } });
    }
  });
}

if (!configurado) {
  // Sin Firebase: modo prueba en este navegador
  if (sessionStorage.getItem('mislucas-prueba')) abrir(storeLocal(alCambiar), { onSalir: () => { sessionStorage.removeItem('mislucas-prueba'); vista = null; pedirLogin(); } });
  else pedirLogin();
} else {
  mostrarCargando(root);
  getRedirectResult(auth).catch(e => pedirLogin('No se pudo entrar: ' + (e.code || e.message)));
  onAuthStateChanged(auth, usuario => {
    if (store) { store.cerrar(); store = null; vista = null; }
    if (!usuario) { pedirLogin(aviso || undefined); aviso = null; return; }
    // App privada: si entra otra cuenta de Google, se cierra la sesión sin abrir nada
    if (!permitido(usuario)) {
      aviso = `Esta app es privada. ${usuario.email || 'Esa cuenta'} no tiene acceso.`;
      salir();
      return;
    }
    const st = storeFirebase(usuario.uid, alCambiar, e => {
      if (e.code === 'permission-denied') pedirLogin('Firebase rechazó el acceso. Revisa que pegaste las reglas de firestore.rules.');
    });
    abrir(st, { email: usuario.email, onSalir: () => salir() });
  });
}
