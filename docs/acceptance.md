# Aceptación manual — BioSignal

Registro de verificación manual del prototipo. **No se ejecutan pruebas
automatizadas:** cada flujo se comprueba a mano y se deja constancia del
resultado.

- **Fecha de la verificación:** 2026-12-03
- **Entorno:** Linux local, Node.js 24, Next.js 16.5.0
- **Build:** producción (`npm run build` + `npm start`)

## Issue #4 — Acceso, roles y sesión

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; rutas `/`, `/catalog`, `/signals/[id]`, `/login` y `/admin` generadas |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Consulta pública sin sesión | `GET /`, `/catalog` y `/signals/ecg-01` sin cookie | **Pasa:** las tres responden `200` |
| Visitante sin acceso a administración | `GET /admin` sin cookie | **Pasa:** `307` a `/login?next=%2Fadmin` |
| Ingreso del Consultor | Formulario de login con `consultor` / `Consultor123!`; luego `GET /catalog` y `GET /admin` | **Pasa:** login `303` a `/catalog`; catálogo `200`; `/admin` responde `403` con la vista «Acceso denegado» |
| Ingreso del Administrador | Formulario de login con `admin` / `Admin123!`; `GET /admin` | **Pasa:** login `303` a `/catalog`; `/admin` responde `200` y muestra «Área restringida» y «Administración» |
| Expiración del Administrador | Servidor con `AUTH_ADMIN_TIMEOUT_MINUTES=0.02`; login, espera de 2 s y `GET /admin` | **Pasa:** redirige `307` a `/login?expired=1` y elimina la cookie |
| Bloqueo por intentos fallidos | Cinco intentos incorrectos con `consultor`; luego intento con contraseña correcta | **Pasa:** el quinto intento muestra «Cuenta bloqueada temporalmente por intentos fallidos. Reintente en 15 minutos.»; el intento posterior con contraseña correcta sigue bloqueado |
| Cierre de sesión | Login como Administrador y envío del formulario «Cerrar sesión» | **Pasa:** responde `303` a `/`; `Set-Cookie` vacía la sesión; `GET /admin` vuelve a redirigir al login |
| Cookie de sesión | Inspección de `Set-Cookie` y de `getSessionCookieOptions()` | **Pasa:** `HttpOnly`, `SameSite=Lax`, `Path=/`; `Secure` desactivado por defecto |
| Cookie manipulada | Modificación de la firma de la cookie y `GET /admin` | **Pasa:** `307` a `/login?next=%2Fadmin`; la sesión no se acepta |
| Sin registro ni recuperación | `GET /register`, `/forgot-password` y `/reset-password` | **Pasa:** las tres responden `404` |
| Auditoría | Revisión de `data/audit.log.json` durante los intentos | **Pasa:** se registran `auth.login`, `auth.lock` y `auth.logout` con usuario, resultado y detalle |

### Evidencia adicional

- El login devuelve `303 See Other` con `Location: /catalog` y una cookie
  `biosignal_session` firmada.
- El acceso de un Consultor a `/admin` devuelve `403` con el HTML de
  «Acceso denegado».
- El token de Administrador inactivo se distingue de una cookie inválida: la
  firma se verifica y se redirige a `/login?expired=1`.
- El estado de intentos y el registro de auditoría se restauraron a su estado
  inicial después de las pruebas para no dejar bloqueos ni eventos de prueba.

### Limitaciones aceptadas

- El estado de bloqueo vive en `data/auth-state.json` y es de una sola
  instancia.
- No hay rate limiting por IP ni revocación server-side de sesiones.
- El secreto HMAC por defecto es de demostración; debe reemplazarse con
  `AUTH_SESSION_SECRET` fuera de localhost.
- La autenticación no es productiva y no debe presentarse como segura.

## Issue #5 — Catálogo público

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; `/catalog` se genera como ruta parcialmente prerenderizada |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Catálogo público | `GET /catalog` sin cookie | **Pasa:** responde `200` y muestra «Catálogo público» |
| Listado completo | Contar tarjetas del HTML renderizado | **Pasa:** 30 tarjetas (`data-signal-id`), 15 ECG y 15 EEG |
| Búsqueda | `GET /catalog?q=fibrilacion` | **Pasa:** 2 resultados; la búsqueda ignora acentos y mayúsculas |
| Filtro por tipo | `GET /catalog?type=EEG` | **Pasa:** 15 resultados |
| Filtros combinados | `GET /catalog?type=ECG&ageGroup=Pediatría` | **Pasa:** 4 resultados |
| Filtro por patología | `GET /catalog?pathology=Descarga%20epileptiforme` | **Pasa:** 4 resultados |
| Orden | `sort=recent`, `sort=oldest` y `sort=name` | **Pasa:** el primero es `eeg-15`, `ecg-01` y `ecg-06` respectivamente |
| Estado vacío | `GET /catalog?q=zzzz` | **Pasa:** muestra «Sin resultados» y el enlace para limpiar filtros |
| Enlaces de cada resultado | Inspección del HTML | **Pasa:** cada tarjeta enlaza a `/signals/[id]` y a `/signals/[id]#visor` |
| Lectura sin JavaScript | El HTML de `GET /catalog` ya contiene las tarjetas y los filtros | **Pasa:** la lectura inicial es Server Component |
| Papelera solo para Administrador | Se marcó temporalmente `ecg-15` como `deleted`; se consultó con y sin sesión de Administrador | **Pasa:** el público ve 29 tarjetas y ninguna de `ecg-15`; el Administrador ve la sección «Papelera» con `ecg-15` |
| Restauración de datos | Se restauró `data/catalog.json` después de la prueba | **Pasa:** el catálogo vuelve a tener 30 registros activos |

### Estados implementados

- `app/catalog/loading.tsx`: esqueleto de carga.
- `app/catalog/error.tsx`: mensaje de error y reintento.
- Estado vacío dentro de la página cuando los filtros no devuelven resultados.
- Papelera en una sección separada, visible solo para el Administrador.

## Issue #6 — Ficha pública de señal

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; se agrega `/admin/signals/[id]/edit` como ruta protegida |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Ficha pública | `GET /signals/ecg-01` sin cookie | **Pasa:** responde `200` y muestra la ficha completa |
| Metadatos | Inspección del HTML de `ecg-01` | **Pasa:** tipo, patología, grupo etario, equipamiento, canales, frecuencia, duración, tamaño, fechas, sanitización y hash SHA-256 |
| Canales desde EDF | Conteo de canales renderizados | **Pasa:** `ecg-01` 3 canales, `eeg-01` 8 canales, `eeg-15` 21 canales |
| Datos de cada canal | Inspección de las tarjetas de canal | **Pasa:** etiqueta, unidad, rango físico, rango digital, frecuencia y transductor |
| Visualizador | Enlace «Ver en el visualizador» | **Pasa:** enlaza a `#visor` y la sección existe en la ficha |
| Descarga pública | `GET /signals/ecg-01` sin sesión | **Pasa:** no muestra «Descargar EDF»; muestra «Iniciar sesión para descargar» |
| Descarga autenticada | `GET /signals/ecg-01` con cookie de Administrador y de Consultor | **Pasa:** ambos ven «Descargar EDF» |
| Acciones de Administrador | Comparar ficha pública, Consultor y Administrador | **Pasa:** «Editar metadatos» y «Vista de Administrador» solo aparecen con rol Administrador |
| Ruta de edición protegida | `/admin/signals/ecg-01/edit` sin sesión, Consultor y Administrador | **Pasa:** `307` al login, `403` y `200` respectivamente |
| Señal inexistente | `GET /signals/no-existe` | **Pasa:** responde `404` con «Página no encontrada» |
| Señal dada de baja | Se marcó temporalmente `ecg-15` como `deleted` y se consultó con y sin sesión | **Pasa:** público y Consultor reciben `404`; el Administrador recibe `200` con «Dado de baja» |
| Restauración de datos | Se restauró `data/catalog.json` después de la prueba | **Pasa:** el catálogo vuelve a tener 30 registros activos |
| Navegación | Inspección de breadcrumb y enlace de retorno | **Pasa:** Inicio / Catálogo / señal y «Volver al catálogo» |
| Legibilidad móvil | Grid de una columna, hash con `break-all` y sin tablas anchas | **Pasa:** la ficha se apila en pantallas pequeñas |

### Nota técnica

Con Cache Components, `notFound()` dentro de la página conserva el estado `200`
del shell inicial. Para devolver un `404` real en señales inexistentes o dadas
de baja, la comprobación se hace en `proxy.ts` antes del streaming.

### Limitación conocida

- El enlace de descarga se muestra solo con sesión, pero los archivos EDF viven
  en `public/edf/` y todavía se pueden pedir por URL directa. La restricción
  efectiva, la verificación de hash y la auditoría corresponden a la issue #11.

## Próximas verificaciones

Las secciones de las issues #3, #7, #8, #9, #10, #11, #12, #13 y #14
se completarán a medida que se implementen y verifiquen esos flujos.
