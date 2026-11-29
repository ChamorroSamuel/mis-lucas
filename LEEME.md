# Mis Lucas

Tu app de finanzas de sueldo a sueldo, con el diseño negro y oro. Funciona en el celular como una app instalada, guarda tus datos en tu cuenta de Google con Firebase y se publica gratis en Netlify.

## 1. Probarla ya en tu PC (sin Firebase)

1. Abre una terminal en esta carpeta (`Z:\MIS LUCAS`).
2. Escribe `npm run dev`.
3. Abre http://localhost:5173 y toca **Probar en este navegador**.

En modo prueba los datos se guardan solo en ese navegador. Sirve para ver que todo funciona antes de conectar Firebase.

## 2. Qué hace la app

- **Inicio:** la tarjeta dorada con lo que te queda para gastar hasta el próximo sueldo, tus sobres, compromisos, metas y últimos movimientos.
- **Ya me pagaron:** reparte el sueldo (diezmo, familia y el aporte de cada meta) y te dice qué transferir en tu banco.
- **Anotar (+):** gasto, ingreso o ahorro en tres toques. Te avisa cuánto te queda en el sobre.
- **Movimientos:** la lista de cada ciclo, con flechas para ver ciclos anteriores.
- **Metas:** tu cuenta de ahorro dividida en apartados. Puedes crear, editar, ordenar y borrar metas, mover plata entre ellas, registrar que la usaste y cuadrar con tu banco.
- **Plan:** tu sueldo y tus topes, los próximos seis sueldos, las personas de los regalos, modo claro u oscuro y la descarga de tus movimientos para Excel.

La app **no mueve plata ni se conecta a tu banco**. Tú haces las transferencias y la app las anota. Cada ciclo va del sueldo de fin de mes al siguiente: el sueldo del 30 de noviembre paga diciembre.

## 3. Conectar Firebase (gratis, unos 10 minutos)

1. Entra a https://console.firebase.google.com con tu cuenta de Google.
2. **Crear un proyecto** → nombre `mis-lucas` → Google Analytics desactivado → Crear.
3. Menú **Compilación → Authentication → Comenzar**. En «Método de acceso» elige **Google**, actívalo, pon tu correo de asistencia y guarda.
4. Menú **Compilación → Firestore Database → Crear base de datos**.
   - Ubicación: `southamerica-east1 (São Paulo)`, que es la más cercana a Lima.
   - Modo: **producción**.
5. En Firestore, pestaña **Reglas**: borra lo que haya, pega el contenido del archivo `firestore.rules` de esta carpeta y toca **Publicar**.
6. Engranaje ⚙ → **Configuración del proyecto** → «Tus apps» → ícono web `</>` → apodo `Mis Lucas` → Registrar app. No marques Firebase Hosting.
7. Copia el bloque `firebaseConfig` que te muestra y pégalo en `src\firebase-config.js`, reemplazando los valores vacíos. Si prefieres, mándamelo y lo hago yo.

Esos datos no son secretos: solo identifican tu proyecto. La seguridad la dan las reglas del paso 5, que solo dejan a tu cuenta leer y escribir tus datos.

## 4. Publicarla en Netlify (gratis)

1. Crea tu cuenta en https://app.netlify.com. Puedes entrar con tu Google.
2. En la terminal, dentro de esta carpeta: `npm run build`. Se crea la carpeta `dist`.
3. En Netlify: **Add new project → Deploy manually** y arrastra la carpeta `dist`.
4. En **Project configuration → Change project name** ponle un nombre, por ejemplo `mis-lucas-tuyo`. Tu dirección queda así: `https://mis-lucas-tuyo.netlify.app`.
5. De vuelta en Firebase: **Authentication → Configuración → Dominios autorizados → Agregar dominio** y pon `mis-lucas-tuyo.netlify.app`. Sin esto, «Entrar con Google» no funciona.

## 5. Instalarla en el celular

- **Android (Chrome):** abre tu dirección de Netlify → menú ⋮ → **Instalar app** o **Agregar a pantalla principal**.
- **iPhone (Safari):** abre tu dirección → botón Compartir → **Agregar a inicio**.

La primera vez entras con Google y eliges **Empezar con mis datos**. Se cargan tu plan del Excel, tus dos metas y tu ahorro actual.

## 6. Cuando cambies algo

1. `npm run build`.
2. En Netlify, entra a tu proyecto → **Deploys** → arrastra otra vez la carpeta `dist`.

El celular se actualiza solo la próxima vez que abras la app.

## Archivos

| Archivo | Qué es |
|---|---|
| `src/app.js` | Pantallas, cálculos de ciclos, sobres, metas y reparto |
| `src/datos.js` | Dónde se guardan los datos: Firebase o modo prueba |
| `src/firebase.js` | Conexión con Firebase y entrada con Google |
| `src/firebase-config.js` | **Aquí pegas tu configuración** |
| `src/estilos.css` | El diseño negro y oro, la tarjeta y las animaciones |
| `src/main.js` | Arranque: entrada, primera vez y la app |
| `firestore.rules` | Reglas de seguridad para pegar en Firebase |
| `netlify.toml` | Configuración para Netlify |
| `public/` | Íconos de la app |

En Firestore, tus datos quedan así:

```
usuarios/{tu-id}                    plan, personas de los regalos, modo
usuarios/{tu-id}/movimientos/{id}   fecha, tipo, sobre o meta, monto, cuenta, nota
usuarios/{tu-id}/metas/{id}         nombre, meta, aporte por sueldo, para cuándo, orden
```

El saldo de cada meta no se guarda aparte: se calcula sumando sus movimientos, así nunca se descuadra.
