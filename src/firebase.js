import { initializeApp } from 'firebase/app';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, onAuthStateChanged, signOut
} from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { firebaseConfig, correosPermitidos } from './firebase-config.js';

export const permitido = usuario => !!usuario?.email && correosPermitidos.includes(usuario.email.toLowerCase());

// Mientras no pegues tu configuración, la app funciona en "modo prueba" (solo en este navegador).
export const configurado = !!firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('PEGA');

export const app = configurado ? initializeApp(firebaseConfig) : null;
export const auth = app ? getAuth(app) : null;
// Caché local: puedes anotar sin señal y se sube cuando vuelve la conexión
export const db = app
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null;

export async function entrarConGoogle() {
  const proveedor = new GoogleAuthProvider();
  proveedor.setCustomParameters({ prompt: 'select_account', login_hint: correosPermitidos[0] });
  try {
    await signInWithPopup(auth, proveedor);
  } catch (e) {
    // Si el navegador bloquea la ventana, entramos redirigiendo
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, proveedor);
    } else if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      throw e;
    }
  }
}

export const salir = () => signOut(auth);
export { onAuthStateChanged, getRedirectResult };
