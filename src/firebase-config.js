// Configuración del proyecto de Firebase "mis-lucas".
// Estos datos no son secretos: identifican tu proyecto. La seguridad la dan las reglas de firestore.rules.
export const firebaseConfig = {
  apiKey: 'AIzaSyASOnx8S2O-QgfAq8U7e8sLmnJwiG1P2Aw',
  authDomain: 'mis-lucas-59259.firebaseapp.com',
  projectId: 'mis-lucas-59259',
  storageBucket: 'mis-lucas-59259.firebasestorage.app',
  messagingSenderId: '559345737318',
  appId: '1:559345737318:web:e0c4e51062d706f86e97a7'
};

// Únicas cuentas de Google que pueden entrar. Las reglas de firestore.rules repiten este candado.
export const correosPermitidos = ['theteacher2017@gmail.com'];
