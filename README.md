# BioSignal — Prototipo local

Prototipo académico del **Banco de Señales Biomédicas de la UNViMe**. Permite
demostrar el flujo de carga, catalogación, anonimización, visualización y
exportación de señales EDF/EDF+ sin depender de servicios externos.

> **Aviso:** es un trabajo práctico ficticio. No hay pacientes reales, ni
> sistema en producción, ni validez legal de la anonimización. No utilizar con
> fines clínicos ni presentarlo como un producto certificado.

## Requisitos

- Node.js **≥ 22**
- npm **≥ 10**

No se necesitan variables de entorno, base de datos, Docker ni acceso a redes
externas. Para el acceso hay variables opcionales de demostración (ver
[Acceso de demostración](#acceso-de-demostración)).

## Comandos

```bash
npm install       # instala dependencias
npm run dev       # servidor de desarrollo en http://localhost:3000
npm run build     # build de producción
npm start         # sirve el build de producción
npm run lint      # ESLint
npm run typecheck # comprobación de tipos con TypeScript
npm run seed      # genera el dataset sintético y actualiza el catálogo
npm run seed:verify # verifica el dataset generado
npm run auth:hash -- 'contraseña' # genera un hash scrypt para auth-users.json
```

## Acceso de demostración

La **consulta de señales es pública**: la home, el catálogo y las fichas
(`/`, `/demo`, `/catalog`, `/signals/[id]`) se pueden visitar sin iniciar
sesión. El login queda reservado para las tareas de gestión y el prototipo
tiene exactamente dos perfiles: **Administrador** y **Consultor**. No hay
registro público ni recuperación de contraseña.

| Usuario | Rol | Contraseña demo | Acceso |
| :--- | :--- | :--- | :--- |
| `admin` | Administrador | `Admin123!` | Consulta pública y `/admin/**` |
| `consultor` | Consultor | `Consultor123!` | Consulta pública; sin acceso a `/admin/**` |

Las contraseñas no están en texto plano en el código: `data/auth-users.json`
guarda hashes `scrypt` con sal aleatoria. Las credenciales de arriba son
explícitamente de demostración y están documentadas para poder probar el flujo.

La demo pública vive en `/demo`: muestra una única señal sintética elegida por
`DEMO_SIGNAL_ID`, reutiliza el visualizador en modo lectura y no ofrece acciones
de administración ni descarga. La home y la demo incluyen un banner al portal de
admisiones configurado con `NEXT_PUBLIC_ADMISSIONS_URL`.

La sesión vive en una cookie `httpOnly` firmada con HMAC. El Administrador
cierra sesión por inactividad a los 30 minutos; al quinto intento fallido
consecutivo la cuenta se bloquea temporalmente y el evento se registra en
`data/audit.log.json`. El estado de intentos se guarda en `data/auth-state.json`.
Cerrar sesión elimina la cookie y vuelve a la home pública.

Variables opcionales:

| Variable | Valor por defecto | Uso |
| :--- | :--- | :--- |
| `AUTH_SESSION_SECRET` | secreto demo interno | Secreto HMAC; definir uno propio fuera de localhost. |
| `AUTH_ADMIN_TIMEOUT_MINUTES` | `30` | Inactividad del Administrador (admite decimales para la demo). |
| `AUTH_LOCK_MINUTES` | `15` | Duración del bloqueo por intentos fallidos. |
| `AUTH_COOKIE_SECURE` | `0` | Poner `1` sólo si se sirve por HTTPS. |
| `UPLOAD_MAX_MB` | `50` | Tamaño máximo de un EDF/EDF+ cargado desde `/admin/upload`. El límite de la Server Action se ajusta al iniciar el build. |
| `NEXT_PUBLIC_ADMISSIONS_URL` | `https://www.unvime.edu.ar/ingresantes/` | Portal de admisiones enlazado desde el banner público. |
| `DEMO_SIGNAL_ID` | `ecg-02` | Registro activo y sanitizado que se muestra en `/demo`. |

## Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS 4** para estilos (configuración CSS-first en `app/globals.css`)
- **Server Components** para lecturas y **Server Actions** para escrituras
- Sin ORM, base de datos, backend separado ni llamadas a APIs de terceros

## Diseño

La interfaz es simple y formal, con **modo claro como única variante**. La
paleta, la tipografía, los componentes y el tratamiento del contenido están
definidos en [`docs/guia-de-diseno.md`](docs/guia-de-diseno.md).

## Estructura

```
proxy.ts                protección de rutas y renovación de sesión admin
app/                    rutas, layouts, estilos y páginas
  layout.tsx            layout raíz: navegación, encabezado y pie
  page.tsx              home pública
  demo/page.tsx         demo pública con el visualizador precargado
  actions/auth.ts       Server Actions de login y logout
  actions/upload.ts     Server Action de ingesta EDF/EDF+
  actions/signals.ts    Server Actions de edición, baja y restauración
  login/page.tsx        acceso de demostración para gestión
  login/login-form.tsx  formulario cliente con validación
  catalog/page.tsx      catálogo público con búsqueda, filtros y papelera
  signals/[id]/page.tsx ficha pública con metadatos y canales
  files/[filename]/     entrega EDF para el visor público
  download/[id]/        descarga autenticada con verificación y auditoría
  admin/page.tsx        gestión restringida al Administrador
  admin/signals/        listado, papelera y edición de señales
  admin/upload/         formulario y pantalla de resultado de la ingesta
  forbidden.tsx         UI del error 403
  not-found.tsx         página 404
  error.tsx             manejo básico de errores
components/             UI compartida (navegación, placeholders)
  session-nav.tsx       sesión, enlace admin y logout en el encabezado
  signal-viewer.tsx     visualizador Canvas con paneo, zoom y canales
  admissions-banner.tsx banner configurable al portal de admisiones
lib/                    lógica de negocio (ver lib/README.md)
  catalog.ts            esquema SignalRecord y acceso a data/catalog.json
  demo.ts               selección de la señal demo y URL de admisiones
  auth.ts               DAL de sesión, RBAC y autenticación
  auth-token.ts         payload y firma HMAC de la sesión
  auth-store.ts         usuarios, hash scrypt y estado de bloqueo
  auth-routes.ts        política de rutas públicas y solo Admin
  audit.ts              registro local de eventos
  signal-metadata.ts    validación compartida de metadatos académicos
  admin-signals.ts      edición, baja lógica y restauración de señales
  download.ts           verificación SHA-256 y preparación de descargas
  ingest.ts             validación, sanitización y alta de una carga EDF/EDF+
  edf/writer.ts         escritor EDF mínimo
  edf/sanitizer.ts      sanitización de cabecera y anotaciones TAL
  edf/                  parser EDF/EDF+ (issue #3, documentado en lib/edf/README.md)
data/
  catalog.json          metadatos de las señales
  auth-users.json       usuarios demo con hash scrypt
  auth-state.json       intentos fallidos y bloqueos
  audit.log.json        registro de auditoría local
docs/
  guia-de-diseno.md     guía visual simple y formal, en modo claro
  acceptance.md         registro de verificación manual y límites
  evidencia-issue-14/   capturas de la QA final del prototipo
public/edf/             archivos EDF sanitizados; se sirven por /files/[filename]
scripts/
  seed.ts               generador del dataset sintético
  synthetic-signals.ts  generadores determinísticos ECG/EEG
  verify-dataset.ts     verificación del dataset generado
  hash-password.ts      generador de hashes para auth-users.json
```

## Arquitectura del prototipo

Todo el estado vive en archivos del repositorio. Las lecturas se hacen desde
Server Components leyendo `data/`, y las escrituras se hacen mediante Server
Actions sobre el filesystem local. Las señales se guardan en `public/edf/` y se
entregan mediante la ruta `/files/[filename]`, que lee el archivo en tiempo de
ejecución para que una carga nueva esté disponible sin reiniciar el servidor.
La consulta del catálogo y las fichas es pública; solo las rutas `/admin/**`
requieren una sesión de Administrador. La demo de `/demo` reutiliza el
visualizador en modo lectura con una única señal configurada por
`DEMO_SIGNAL_ID`; la home y la demo enlazan al portal de admisiones definido en
`NEXT_PUBLIC_ADMISSIONS_URL`.

La ingesta de `/admin/upload` valida extensión, tamaño y cabecera antes de
escribir. Luego reemplaza los datos identificatorios de la cabecera, reconstruye
el TAL de *timekeeping* y elimina el texto de las anotaciones TAL, guarda el
archivo con un nombre aleatorio, calcula su SHA-256, agrega la ficha al catálogo
y registra el evento en la auditoría. Es una sanitización de prototipo, no un
proceso certificado de anonimización.

La curaduría de `/admin/signals` permite editar los metadatos académicos, dar de
baja una señal de forma lógica y restaurarla desde la papelera. Las bajas no
eliminan el EDF ni la entrada del catálogo: solo cambian el estado, de modo que
la señal deja de aparecer en el catálogo público y en la ficha. Cada operación
se registra en `data/audit.log.json`.

La descarga de la ficha requiere sesión y se sirve por `/download/[id]`. Antes
de entregar el archivo, la ruta vuelve a leer el EDF, calcula su SHA-256, lo
compara con el hash del catálogo y bloquea la operación si no coincide o si la
señal no está sanitizada. La fecha de la última verificación se guarda en el
catálogo y la descarga queda auditada con usuario y resultado. El visor público
usa `/files/[filename]`, que solo entrega archivos catalogados y sanitizados.

La fuente de verdad del alcance es el repositorio documental de BioSignal, en
particular `AGENTS.md` y `content/contexto-del-proyecto.md`.

## Dataset sintético

`npm run seed` genera **30 archivos EDF** en `public/edf/` y actualiza
`data/catalog.json`:

| Tipo | Cantidad | Canales | Frecuencia | Duración |
| :--- | -------: | :------ | ---------: | :------- |
| ECG | 15 | 3, 6 y 12 derivaciones | 250 Hz | 10 s |
| EEG | 15 | 8, 19, 21 y 32 canales | 256 Hz | 20, 25 y 30 s |

Hay al menos tres patologías y tres grupos etarios distintos por tipo. Los
equipos y las identidades son sintéticos: las cabeceras usan `X` como
identificación del paciente y las notas aclaran la ausencia de datos
personales. Los archivos se versionan para que el prototipo funcione sin
ejecutar el seed.

El seed es **determinístico y repetible**: produce los mismos bytes y hashes en
cada ejecución, reemplaza solo las entradas correspondientes al dataset y
preserva otros registros que se hubieran agregado al catálogo. `npm run
seed:verify` comprueba el resultado (cantidades, hashes, cabeceras EDF y
ausencia de datos personales).

## Límites explícitos

- **Sin base de datos:** metadatos en `data/catalog.json`.
- **Sin backend ni API separada:** solo Next.js.
- **Sin pruebas automatizadas:** al ser un prototipo, la verificación es manual
  y se apoya en `npm run seed:verify` para el dataset.
- **Sin servicios externos:** ni fuentes remotas, ni APIs de terceros, ni
  despliegue productivo.
- **Sin TLS, sin Docker y sin CI/CD.**
- **Datos sintéticos o anonimizados:** nunca datos personales reales.
- **Autenticación de demostración:** no es un sistema seguro de producción; el
  secreto HMAC por defecto es público y debe reemplazarse con
  `AUTH_SESSION_SECRET` si se prueba fuera de localhost.
- **Sesión sin revocación server-side:** cerrar sesión borra la cookie, pero un
  token copiado seguiría siendo válido hasta su expiración.
- **Bloqueo local:** el estado de intentos vive en un archivo y no es
  multi-instancia; no hay rate limiting por IP.
- **Una sola instancia:** el filesystem local no es compartido ni escalable.
- **Sin cumplimiento legal real:** la Ley 25.326 solo se demuestra en el flujo.
- **Sanitización de prototipo:** reemplaza identificadores de cabecera y
  anotaciones TAL, pero no es una anonimización certificada ni irreversible.
- **Sin umbrales productivos:** no se garantizan 100 usuarios concurrentes,
  99,9 % de disponibilidad, TLS 1.3 ni≥30 FPS.

## Estado del trabajo

| Issue | Alcance |
| :---- | :------ |
| #1 | Scaffold Next.js local-only y estructura base (completada) |
| #2 | Esquema de catálogo y generador de dataset EDF sintético (completada) |
| #3 | Parser EDF/EDF+ (completada) |
| #4 | Login, roles y sesión de demostración; consulta pública (completada) |
| #5 a #8 | Catálogo, ficha y visualizador (completadas) |
| #9 | Ingesta administrativa EDF/EDF+ con validación y sanitización (completada) |
| #10 | Edición de metadatos, baja lógica, restauración y auditoría (completada) |
| #11 | Descarga sanitizada con SHA-256 verificado y auditoría (completada) |
| #12 | Demo pública, banner institucional y consulta sin credenciales (completada) |
| #13 | Guía de diseño, responsive y accesibilidad WCAG 2.1 AA (completada) |
| #14 | QA final, evidencia manual y límites documentados (completada) |
