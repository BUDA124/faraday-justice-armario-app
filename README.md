# Armario & Compras

Aplicación web y PWA instalable para organizar tu armario masculino actual, planificar tus outfits de la semana o maletas de viaje y controlar tus futuras compras físicas.

## Módulos incluidos

- **Mi Armario (`/armario`):** Catálogo visual (`2` columnas en móvil, `4–5` en escritorio) con recorte automático de fondo en el dispositivo (`@imgly/background-removal`), filtros por categoría, subcategoría, estado (*Disponible*, *En lavandería*, *Prestada*) y ocasión, además de selección múltiple por *long-press* o botón **Seleccionar**.
- **Compras (`/compras`):** Control de necesidades por categoría (*Qué me hace falta*), tablero de referencias con presupuesto estimado (`tabular-nums`), filtro **Solo Prioridad Alta**, **Vista en tienda** y transición atómica **"Lo compré"** para fotografiar la prenda real y moverla a *Mi Armario*.
- **Planificador (`/planificador`):** Outfits de la semana (**Lunes a Domingo**) con conjuntos reutilizables, **Maleta de viaje** con checklist visual y acceso rápido por ocasión.

---

## 1. Desarrollo local

```bash
npm install
npm run dev
```

*(En Windows PowerShell con ExecutionPolicy restringida, usa `npm.cmd install` y `npm.cmd run dev`).*

Abre `http://localhost:3000`:
- Sin configurar Firebase aún, puedes pulsar **"Explorar interfaz (Vista Previa)"** para probar toda la app usando almacenamiento local `IndexedDB`.

---

## 2. Configurar Firebase Spark (100% gratis, sin tarjeta de crédito)

La aplicación utiliza **únicamente** `Firebase Auth` y `Cloud Firestore` (las fotos recortadas se guardan en `WebP` comprimido `<= 800 px` dentro de la colección inmutable `users/{uid}/images` con caché offline en `IndexedDB`, sin necesidad de activar `Firebase Storage`).

1. Entra a [Firebase Console](https://console.firebase.google.com/) y crea un proyecto nuevo en el plan gratuito **Spark**.
2. En **Compilación → Authentication → Sign-in method**, habilita **Correo electrónico/contraseña** y/o **Google**.
3. En **Compilación → Firestore Database**, crea la base de datos en **modo producción**.
4. Publica las reglas de seguridad incluidas en [`firestore.rules`](./firestore.rules):
   - Opción rápida desde la consola: copia el contenido de `firestore.rules` en **Firestore Database → Reglas** y pulsa **Publicar**.
   - O con Firebase CLI: `firebase deploy --only firestore:rules`.
5. En **Configuración del proyecto → Tus apps → App web (`</>`)**, registra la app y copia tus credenciales a `.env.local` tomando como base `.env.local.example`:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

---

## 3. Despliegue en Vercel (HTTPS gratuito para cámara y PWA)

1. Sube este repositorio a GitHub / GitLab / Bitbucket.
2. Importa el proyecto en [Vercel](https://vercel.com/) (plan **Hobby** gratuito).
3. En **Settings → Environment Variables**, agrega las 5 variables `NEXT_PUBLIC_FIREBASE_*` de tu `.env.local`.
4. Haz deploy.
5. **Paso importante para Google Sign-In:** copia tu dominio asignado por Vercel (ej. `tu-app.vercel.app`, sin `https://`) y agrégalo en **Firebase Console → Authentication → Settings → Authorized domains**.

---

## 4. Instalar en tu celular (PWA)

- **Android (Chrome):** abre tu URL de Vercel, pulsa **Instalar** en la barra superior de la app (o menú `⋮ → Instalar aplicación`).
- **iPhone / iPad (Safari):** abre tu URL de Vercel, pulsa el botón **Compartir** y selecciona **Agregar a pantalla de inicio**.

Una vez instalada y abierta la app al menos una vez, tus referencias de compra y prendas quedan en caché offline (`persistentLocalCache` + Service Worker) para consultarlas incluso sin señal dentro de centros comerciales.
