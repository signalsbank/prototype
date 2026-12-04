# Aceptación manual — BioSignal

Registro de verificación manual del prototipo. **No se ejecutan pruebas
automatizadas:** cada flujo se comprueba a mano y se deja constancia del
resultado.

- **Última verificación:** 2026-12-04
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

- El enlace de descarga se muestra solo con sesión, pero la entrega pública
  `/files/[filename]` todavía permite pedir el archivo por URL directa. La
  restricción efectiva, la verificación de hash y la auditoría corresponden a la
  issue #11.

## Issue #7 — Visualizador base

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; el componente cliente se incluye en `/signals/[id]` |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Visor público | `GET /signals/ecg-03` sin sesión y ejecución del cliente en Chromium | **Pasa:** el canvas se dibuja con 12 canales |
| ECG de 12 derivaciones | Conteo de canales y dimensiones del canvas | **Pasa:** 12 canales; canvas de 680 × 800 px CSS |
| EEG de 19 canales | `GET /signals/eeg-02` y conteo de canales | **Pasa:** 19 canales; canvas de 680 × 1248 px CSS |
| Eje temporal común | Navegación por ventanas y lectura del `aria-label` | **Pasa:** ventana 0–5 s; «Ventana siguiente» pasa a 5–10 s; ventana de 10 s pasa a 5–15 s |
| Redimensionado | Comparación de canvas CSS y `devicePixelRatio` en escritorio y móvil | **Pasa:** 680 px CSS en escritorio; 291 px CSS y canvas de 582 px con DPR 2 en móvil |
| Móvil | Viewport de 375 px | **Pasa:** 2 de 12 canales por defecto; `scrollWidth` = 375 px, sin desborde horizontal |
| Sin errores de hidratación | Captura de `Log`, excepciones y consola de Chromium durante 4 s | **Pasa:** sin eventos de error |
| Rendimiento | 1,1 s de cambios continuos de ventana con 19 canales | **Pasa:** 67 cuadros, 60 FPS medidos |
| Archivo inválido | Se reemplazó temporalmente `ecg-01.edf` por bytes inválidos | **Pasa:** «Cabecera EDF truncada…» y botón «Reintentar»; la página no se rompe |
| Archivo faltante | Registro temporal con `filename` inexistente | **Pasa:** «No se pudo descargar el archivo EDF (HTTP 404)» y botón «Reintentar» |
| Restauración de datos | Se restauró `catalog.json` y `ecg-01.edf` verificando el SHA-256 | **Pasa:** 30 registros y hash coincidente |

### Notas técnicas

- El EDF se obtiene desde `/edf/<archivo>` y se parsea en el navegador con
  `parseEdf`.
- El dibujo se agenda con `requestAnimationFrame` y se adapta al ancho del
  contenedor con `ResizeObserver`.
- En móvil se muestran 2 canales por defecto y en escritorio hasta 32; el
  selector de canales queda para la issue #8.
- La validación de rendimiento se hizo con Chromium headless y cambios
  continuos en el control de inicio de ventana.

## Issue #8 — Visualizador interactivo

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Paneo con arrastre | Arrastre horizontal sobre el canvas | **Pasa:** 0–5 s → 1,6–6,6 s |
| Límites del paneo | Arrastre extremo a la derecha y a la izquierda | **Pasa:** se detiene en 0–5 s y en 5–10 s |
| Zoom temporal | Botones «Zoom X +» / «Zoom X −» | **Pasa:** 9,4 s → 7,5 s → 9,4 s |
| Zoom centrado en el cursor | Rueda sobre el canvas | **Pasa:** 0–9,4 s → 0,8–8,3 s alrededor del cursor |
| Escala 25 mm/s | Botón «25 mm/s» | **Pasa:** badge visible y ventana de 9,4 s para el ancho disponible |
| Zoom de amplitud global | Control de ganancia global a `x2` | **Pasa:** etiqueta «Ganancia global: x2» |
| Zoom de amplitud por canal | Botón «10 mm/mV (ECG)» | **Pasa:** badge visible y canal I con ganancia `x9.09` |
| Reset de zoom y ganancias | «Restablecer ganancias» y «Vista inicial» | **Pasa:** vuelve a `x1`, quita badges y restaura 0–5 s |
| Mostrar/ocultar canales | Checkbox del canal II | **Pasa:** 12 → 11 canales y canvas de 800 → 736 px |
| Modo «Solo» | Botón «Solo» del canal I | **Pasa:** 1 de 12 canales y canvas de 96 px |
| Mostrar todos | Botón «Mostrar todos» | **Pasa:** vuelve a 12 canales y 800 px |
| Reordenar canales | Botón «Bajar I» | **Pasa:** el orden pasa de I, II a II, I |
| Teclado | Canvas enfocado + flecha derecha | **Pasa:** 0,8–8,3 s → 1,6–9,1 s |
| Rendimiento con 19 canales | 1,1 s de cambios continuos de ventana | **Pasa:** 68 cuadros, 61 FPS |
| Rendimiento con 32 canales | 1,1 s de cambios continuos de ventana | **Pasa:** 67 cuadros, 61 FPS |
| Móvil | Viewport de 375 px y DPR 2 | **Pasa:** 2 de 12 canales, canvas de 160 px CSS, `scrollWidth` = 375 px |
| Errores de consola | Captura de `Log` y excepciones durante toda la prueba | **Pasa:** sin errores |

### Notas técnicas

- Los gestos se probaron con eventos nativos de Chromium (arrastre, rueda y
  teclado) y los controles con sus eventos de React.
- La ganancia global se multiplica por la ganancia de cada canal.
- Los presets se muestran como badges activos y se quitan al modificar el zoom
  correspondiente.
- La persistencia en `localStorage` era opcional y no se incorporó.

## Issue #9 — Ingesta administrativa

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; se agrega `/admin/upload` como ruta dinámica protegida |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Acceso solo para Administrador | `GET /admin/upload` sin cookie, con Consultor y con Administrador | **Pasa:** `307` al login, `403` y `200` respectivamente |
| Formulario completo | Inspección del HTML con sesión de Administrador | **Pasa:** selector de archivo, metadatos iniciales, confirmación, límite de 50 MB y aviso de sanitización de prototipo |
| EDF+ válido con datos personales | Carga real desde Chromium con un EDF+ que contiene nombre, documento, fecha de nacimiento, textos TAL e identificadores de equipamiento | **Pasa:** la pantalla muestra «Carga completada», el resumen de canales, duración, frecuencia, hash y campos sanitizados |
| Catálogo y visualización | Revisión de `data/catalog.json` y de la ficha del registro creado | **Pasa:** la entrada queda con `sanitized: true`, `status: active`, SHA-256 y archivo en `public/edf/`; el visor dibuja el canvas sin errores |
| Disponibilidad inmediata | `GET /files/<archivo>` para un archivo cargado después del build, sin reiniciar el servidor de producción | **Pasa:** responde `200` con el tamaño completo (38,1 MB) y `application/octet-stream` |
| Ruta de archivos segura | `GET /files/..%2F..%2Fdata%2Fauth-users.json` | **Pasa:** responde `400`; solo se admiten nombres `.edf` simples |
| Sanitización de cabecera | Parseo del archivo guardado y búsqueda de los datos personales originales | **Pasa:** `patientId` es `X`, el registro usa un texto genérico y no quedan nombre, documento, fecha de nacimiento, transductor ni reservados originales |
| Anotaciones TAL | Inspección del archivo guardado | **Pasa:** las 4 anotaciones de texto se eliminaron; `getAnnotations()` devuelve 0 y los onsets de *timekeeping* se conservan en `[0, 1]` |
| Muestras preservadas | Comparación de la región de datos del EDF original y del sanitizado | **Pasa:** las muestras digitales son idénticas |
| Extensión incorrecta | Carga de `archivo.txt` | **Pasa:** rechazo con «El archivo debe tener extensión .edf o .edf+.»; sin archivo ni entrada de catálogo |
| Cabecera inválida | Carga de 600 bytes con extensión `.edf` | **Pasa:** rechazo con el mensaje del parser; sin escrituras |
| Tamaño excedido | Límite forzado a `UPLOAD_MAX_MB=0.001` y archivo de 2 KB | **Pasa:** rechazo con «El archivo supera el límite…»; sin escrituras |
| Metadatos incompletos | Envío con nombre vacío | **Pasa:** rechazo con errores por campo; sin escrituras |
| Confirmación obligatoria | Envío sin marcar la confirmación | **Pasa:** rechazo con mensaje y error en el campo de confirmación |
| Auditoría | Revisión de `data/audit.log.json` después de cargas válidas y rechazadas | **Pasa:** cada operación registra `ingest.upload`, usuario, objetivo, resultado, detalle y fecha |
| Rendimiento | Ingesta completa de un EDF válido de 38,1 MB en un directorio aislado | **Pasa:** 176 ms, muy por debajo de los 30 s |
| Sin base de datos ni API externa | Revisión del flujo | **Pasa:** solo Server Action, parser/sanitizador y filesystem local |

### Notas técnicas

- La validación de extensión, tamaño, metadatos y confirmación ocurre antes de
  leer el archivo completo y antes de escribir cualquier dato.
- La Server Action usa `requireAdmin()` además de la protección de `proxy.ts`.
- Si falla la escritura del catálogo después de guardar el archivo, el archivo
  recién creado se elimina para no dejar el repositorio a medias.
- El límite de la Server Action y el búfer del proxy se configuran como
  `UPLOAD_MAX_MB + 10` MB para que un archivo apenas excedido llegue a la acción
  y reciba un mensaje claro. Sin `proxyClientMaxBodySize`, el proxy truncaría
  las cargas de más de 10 MB antes de la Server Action.
- Los EDF se entregan con `app/files/[filename]/route.ts` en lugar de depender
  del servidor estático de `public/`: así un archivo cargado después del build
  se puede visualizar y descargar sin reiniciar.
- Los datos de prueba se restauraron después de la verificación: el catálogo
  volvió a 30 registros y se eliminaron los archivos cargados.

### Limitación aceptada

- La sanitización es de prototipo. No certifica anonimización, no evalúa
  reidentificación y no debe usarse con datos personales reales.

## Issue #10 — Administración y curaduría

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; se agregan `/admin/signals` y se completa `/admin/signals/[id]/edit` |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Acceso solo para Administrador | `GET /admin/signals` y `GET /admin/signals/ecg-01/edit` sin cookie, con Consultor y con Administrador | **Pasa:** `307` al login, `403` y `200` respectivamente |
| Edición persistente | Cambio de nombre, tipo (ECG → EMG), patología, grupo etario, equipamiento y notas desde el formulario; lectura posterior de `data/catalog.json` | **Pasa:** los seis campos se guardan y la ficha refleja el nombre actualizado |
| Validación de campos | Envío con el nombre compuesto solo por espacios | **Pasa:** mensaje «Revise los campos marcados» y error por campo; el catálogo no cambia |
| Baja con doble confirmación | Apertura del modal y envío sin marcar la confirmación explícita | **Pasa:** el modal permanece abierto y no se ejecuta la baja |
| Baja lógica | Confirmación explícita dentro del modal | **Pasa:** el registro queda con `status: "deleted"`; el archivo y la entrada se conservan |
| Visibilidad pública | Catálogo público y ficha del registro dado de baja sin sesión | **Pasa:** el nombre no aparece en `/catalog` y `/signals/ecg-01` responde `404` |
| Visibilidad del Administrador | Ficha y papelera con sesión de Administrador | **Pasa:** la ficha responde `200` y `/admin/signals` muestra el registro en la papelera |
| Restauración | Botón «Restaurar» de la papelera administrativa | **Pasa:** el registro vuelve a `status: "active"` y reaparece en el catálogo público |
| Permisos del Consultor | Acceso a la gestión y a la edición con cookie de Consultor | **Pasa:** ambas rutas responden `403`; las Server Actions también usan `requireAdmin()` |
| Auditoría | Revisión de `data/audit.log.json` tras edición válida, edición inválida, baja y restauración | **Pasa:** se registran `signal.update` (éxito y fallo), `signal.delete` y `signal.restore` con usuario, objetivo, resultado y detalle |
| Catálogo y ficha sin reinicio | Navegación después de cada operación sobre el servidor de producción | **Pasa:** las rutas dinámicas y `revalidatePath` reflejan el estado actualizado |
| Sin base de datos ni API externa | Revisión del flujo | **Pasa:** Server Actions, `data/catalog.json`, `data/audit.log.json` y filesystem local |

### Notas técnicas

- La lógica de curaduría vive en `lib/admin-signals.ts`; las Server Actions de
  `app/actions/signals.ts` solo validan la sesión, leen el formulario y
  revalidan las rutas afectadas.
- La validación de metadatos se comparte con la ingesta mediante
  `lib/signal-metadata.ts`, para que alta y edición apliquen los mismos límites.
- `lib/audit.ts` expone `recordAuditEvent`, que no interrumpe la operación si
  falla la escritura de auditoría. Lo usan la ingesta y la curaduría.
- La baja es lógica: no elimina el EDF ni la entrada del catálogo. La
  restauración cambia solo `status` y `updatedAt`; no revierte los metadatos
  editados.
- La papelera pública del catálogo enlaza a `/admin/signals`, donde el
  Administrador puede restaurar cada señal.

### Limitación aceptada

- El visor público usa `/files/[filename]` para leer el EDF y dibujar la señal;
  esa ruta no es la descarga oficial. La descarga verificada y auditada se
  implementa en `/download/[id]` (issue #11).

## Issue #11 — Descarga verificada

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; se agrega `/download/[id]` como ruta dinámica |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Consulta pública sin descarga | `GET /signals/ecg-01` sin cookie y búsqueda del enlace de descarga | **Pasa:** la ficha responde `200`, no incluye `/download/ecg-01` y ofrece «Iniciar sesión para descargar» |
| Descarga sin sesión | `GET /download/ecg-01` sin cookie | **Pasa:** responde `307` a `/login?next=...` y audita `download.edf` como `denied` |
| Descarga con Consultor | `GET /download/ecg-01` con cookie de Consultor | **Pasa:** responde `200`, `application/octet-stream` y `Content-Disposition: attachment` |
| Descarga con Administrador | `GET /download/ecg-01` con cookie de Administrador | **Pasa:** responde `200` y entrega el archivo completo |
| Archivo legible por el parser | Parseo del EDF descargado | **Pasa:** `parseEdf()` lee 3 canales, 10 s de duración y `patientId = X` |
| Integridad del archivo | Comparación del SHA-256 calculado con el hash del catálogo y con el archivo de `public/edf/` | **Pasa:** el hash coincide y los bytes son idénticos al EDF sanitizado |
| Fecha de verificación | Revisión de `data/catalog.json` y de la ficha después de descargar | **Pasa:** se guarda `lastVerifiedAt` y la ficha muestra la fecha |
| Hash incorrecto | Alteración temporal del hash del catálogo y descarga | **Pasa:** redirige a `?download=hash`, la ficha muestra el error y la descarga no se entrega |
| Señal sin sanitizar | Marcado temporal `sanitized: false` | **Pasa:** redirige a `?download=unsafe` y audita el fallo |
| Señal dada de baja | Marcado temporal `status: "deleted"` | **Pasa:** redirige a `?download=deleted` y audita el fallo |
| Archivo ausente | Cambio temporal del nombre a un archivo inexistente | **Pasa:** redirige a `?download=missing` y audita el fallo |
| Solo formato EDF | Búsqueda de enlaces a CSV, JSON, MAT o ZIP en la ficha | **Pasa:** solo se ofrece `/download/[id]` para el EDF |
| Auditoría | Revisión de `data/audit.log.json` tras descargas y bloqueos | **Pasa:** se registran `download.edf` con usuario, objetivo, resultado y detalle |
| Visor público | `GET /files/ecg-01.edf` y visor de la ficha | **Pasa:** el visor sigue funcionando; `/files` solo entrega archivos catalogados y sanitizados |

### Notas técnicas

- `lib/download.ts` concentra la lectura del EDF, el cálculo del SHA-256, la
  comparación con el catálogo, la actualización de `lastVerifiedAt` y la
  auditoría.
- `app/download/[id]/route.ts` exige sesión, bloquea señales no sanitizadas,
  dadas de baja o con hash incorrecto, y responde con el EDF como adjunto.
- Los errores de descarga se comunican mediante redirección a la ficha con un
  código (`hash`, `unsafe`, `deleted`, `missing`, `invalid` o `error`), que la
  página traduce a un mensaje visible.
- El visor público continúa usando `/files/[filename]`, pero esa ruta ahora
  verifica que el archivo esté catalogado, sanitizado y visible para la sesión.
- La verificación no modifica las muestras ni la cabecera del EDF: solo agrega
  la fecha de la última verificación al catálogo.

### Limitación aceptada

- El visor público necesita recibir el EDF completo para dibujarlo en el
  navegador. Por eso `/files/[filename]` sigue entregando bytes a quien consulte
  la ficha, aunque no exista un botón de descarga. La descarga oficial,
  verificada y auditada se realiza únicamente por `/download/[id]`.

## Issue #12 — Acceso público y demo

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; `/` y `/demo` se generan como rutas parcialmente prerenderizadas |
| `npm run seed:verify` | Pasa; 30 registros del seed, 9 patologías y 4 grupos etarios |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Demo sin sesión | `GET /demo` sin cookie | **Pasa:** responde `200` y muestra «Visualizador interactivo» |
| Señal demo visible y manipulable | Inspección del HTML y `GET /files/ecg-02.edf` sin cookie | **Pasa:** el visor recibe la señal demo y el archivo responde `200`; paneo, zoom y canales usan el componente verificado en la issue #8 |
| Señal demo configurable | Servidor con `DEMO_SIGNAL_ID=eeg-02` | **Pasa:** la página muestra la ficha de `eeg-02` y el identificador «Señal demo: eeg-02» |
| Señal demo inexistente | Servidor con `DEMO_SIGNAL_ID=no-existe` | **Pasa:** se muestra el estado de error «La señal de demostración no está disponible» con enlace al catálogo |
| Banner configurable | Servidor con `NEXT_PUBLIC_ADMISSIONS_URL=https://example.com/admisiones`; inspección de `/` y `/demo` | **Pasa:** el enlace aparece en ambas páginas con `target="_blank"`, `rel="noopener noreferrer"` y texto accesible |
| Banner responsive | Inspección de las clases del bloque | **Pasa:** usa una sola columna, `flex-wrap`, `p-5`/`sm:p-6` y no fija anchos; se apila en móvil |
| Sin acceso a administración | `GET /admin` sin cookie | **Pasa:** `307` a `/login?next=%2Fadmin` |
| Catálogo público enlazado | Navegación principal y CTAs de la demo | **Pasa:** «Catálogo» está en el encabezado y la demo enlaza a `/catalog`; `GET /catalog` responde `200` |
| Sin listado completo en la demo | Conteo de `data-signal-id` en `/` y `/demo` | **Pasa:** 0 tarjetas de catálogo; solo se muestra la señal demo |
| Sin acciones de administración ni descarga | Búsqueda de `/admin` y `/download/` en el HTML de `/demo` | **Pasa:** no hay enlaces de administración ni de descarga |
| Señal demo sin PII | `npm run seed:verify` y notas del registro | **Pasa:** la cabecera usa paciente `X` y las notas indican que el registro es sintético y sin datos personales |
| Identificación como demostración | Inspección de la ficha demo | **Pasa:** badges «Demostración» y «Sanitizada», más la leyenda «Señal demo: ecg-02» |
| Navegación por teclado | Inspección del componente y enlaces nativos | **Pasa:** enlaces y botones son nativos; el canvas tiene `tabIndex={0}` y atajos de flechas, Home, End y +/− |
| Contraste y foco | Revisión de `app/globals.css` y de la paleta de la guía | **Pasa:** se usan los tokens `brand`, `ink`, `muted` y `line`; el foco visible global es de 2 px con `outline-offset` |
| Guía de diseño | Revisión visual de la home y la demo | **Pasa:** modo claro, tarjetas con borde, radios discretos, sin sombras ni animaciones llamativas |
| Apertura segura del portal | Inspección del enlace del banner | **Pasa:** incluye `target="_blank"` y `rel="noopener noreferrer"`; una URL inválida cae al portal institucional |

### Notas técnicas

- `lib/demo.ts` concentra la selección de la señal (`DEMO_SIGNAL_ID`, por
  defecto `ecg-02`), la validación de que esté activa y sanitizada, y la lectura
  segura de `NEXT_PUBLIC_ADMISSIONS_URL`.
- La demo reutiliza `components/signal-viewer.tsx` en modo lectura. No incluye
  metadatos editables, baja lógica ni enlaces de descarga.
- `/demo` resuelve el catálogo y la configuración en cada request con `io()` y
  un `loading.tsx`, para reflejar cambios o bajas sin recompilar.
- El banner se renderiza en `/` y `/demo` mediante
  `components/admissions-banner.tsx`; en la home se muestra dentro de
  `Suspense` para no bloquear el resto del shell estático.
- La señal por defecto (`ecg-02`) es parte del dataset sintético versionado y
  no contiene datos personales.

### Limitaciones aceptadas

- La demo muestra una sola señal; la exploración completa se ofrece en
  `/catalog`, que es público.
- `NEXT_PUBLIC_ADMISSIONS_URL` se resuelve en el servidor para cada request;
  no se envía a componentes cliente. Si el valor es inválido, se usa el portal
  institucional por defecto.
- La demo no es una vista clínica ni un visor certificado: solo demuestra el
  componente del prototipo.

## Issue #13 — Guía de diseño, responsive y accesibilidad

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; 13 rutas generadas |
| Lighthouse 12.8.2 (solo accesibilidad) | **100** en `/`, `/catalog`, `/signals/ecg-01`, `/demo` y `/login` |
| Medición a 375 px (CDP, Chromium headless) | `scrollWidth = 375` en `/`, `/catalog`, `/signals/ecg-01`, `/demo`, `/login`, `/admin`, `/admin/signals`, `/admin/signals/ecg-01/edit` y `/admin/upload` |

### Matriz de aceptación

| Criterio | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Consulta pública solo con teclado | Recorrido catálogo → ficha → visor con `Tab`, `Enter`, flechas, `Home`, `End`, `+` y `−`, sin sesión | **Pasa:** enlaces, filtros y botones son nativos; el canvas recibe foco y expone atajos |
| Login y administración solo con teclado | Recorrido de `/login`, `/admin`, tablas y formularios de edición/carga | **Pasa:** todos los controles son nativos y el orden de tabulación sigue el contenido |
| Sin scroll horizontal a 375 px | Medición de `document.documentElement.scrollWidth` en las rutas públicas y administrativas | **Pasa:** todas las rutas miden exactamente 375 px |
| Controles del visualizador accesibles | Revisión de nombres, etiquetas y foco del canvas, sliders y botones | **Pasa:** el canvas tiene nombre y descripción; sliders usan `aria-valuetext`; los botones simbólicos tienen `aria-label`; el foco se dibuja sobre el contenedor |
| Contraste AA | Cálculo de ratios de los tokens principales | **Pasa:** `muted` 5,76:1 sobre blanco y 5,38:1 sobre `surface-alt`; `brand` 8,66:1; `brand-dark` 10,14:1 sobre `brand-soft` |
| Guía de diseño documentada y aplicada | Revisión de `docs/guia-de-diseno.md` y de las pantallas | **Pasa:** modo claro único, paleta institucional, tipografía del sistema, espaciado, responsive y verificación accesible |
| Lighthouse ≥ 90 | Ejecución en home, catálogo y ficha | **Pasa:** 100 en las tres pantallas |
| Vista móvil con 1–2 canales | Carga de la ficha y la demo con viewport de 375 px | **Pasa:** el visualizador oculta desde el tercer canal y muestra «Canales visibles: 2 de N» |
| Cambio de canales en móvil | Apertura de «Canales visibles» y uso de «Mostrar todos», casillas, «Solo» y flechas | **Pasa:** los controles son alcanzables y modifican la vista sin desbordes |
| Foco visible y etiquetas | Inspección de estilos globales y de los formularios | **Pasa:** `:focus-visible` global de 2 px; todos los campos tienen etiqueta visible y los errores usan `aria-describedby` |
| Enlace de salto y textos alternativos | Inspección del layout y de los controles gráficos | **Pasa:** «Saltar al contenido principal» es el primer enlace; canvas, íconos decorativos y banner tienen texto alternativo o `aria-hidden` |
| Mensajes de error y estados vacíos | Catálogo sin resultados, demo sin señal, error del visor y formularios inválidos | **Pasa:** cada estado tiene título, explicación y una acción de recuperación |
| Diálogo de baja lógica | Apertura con teclado, `Tab`, `Shift+Tab`, `Escape` y retorno de foco | **Pasa:** el foco entra en la confirmación, queda atrapado en el diálogo y vuelve al botón de origen al cerrar |

### Notas técnicas

- `app/globals.css` define el modo claro único, el foco visible y la reducción
  de movimiento para `prefers-reduced-motion`.
- El visualizador detecta `(max-width: 767px)` al cargar y deja visibles los dos
  primeros canales; el resto se administra desde el bloque «Canales visibles».
- Las tablas de administración ocultan las columnas secundarias por debajo de
  `md` (768 px) y muestran tipo y fecha dentro de la celda principal.
- El canvas usa `role="img"`, `tabIndex={0}`, nombre accesible, descripción y
  anillo de foco en el contenedor para que `overflow-hidden` no lo recorte.
- Los sliders del visor informan el valor con `aria-valuetext`; los botones
  «Zoom X +/−» incluyen el texto visible en su nombre accesible.
- El diálogo de baja lógica atrapa `Tab` y `Shift+Tab`, cierra con `Escape` y
  devuelve el foco al botón que lo abrió.

### Limitaciones aceptadas

- Lighthouse se ejecutó sobre las rutas públicas indicadas; las rutas
  administrativas se verificaron con sesión mediante medición de ancho y
  recorrido manual, no con Lighthouse.
- La verificación de teclado es manual y no reemplaza una auditoría formal de
  accesibilidad ni pruebas con lectores de pantalla reales.
- El prototipo no implementa tema oscuro ni detección de la preferencia del
  sistema, por decisión de alcance.

## Issue #14 — QA final del prototipo

### Entorno de verificación

- **Fecha:** 2026-12-04.
- **Sistema:** Linux local, Node.js 24.19.0, npm 11.17.0, Next.js 16.5.0.
- **Build:** producción (`npm run build` + `npm start`) en `http://127.0.0.1:3100`.
- **Navegadores:** Chromium 158.0.8127.36 y Firefox 161.0.
- **Resoluciones:** escritorio 1280 × 900 y móvil 375 × 812.
- **Datos:** catálogo restaurado a 30 registros después de las pruebas; el EDF
  temporal de ingesta se eliminó. `data/audit.log.json` y
  `data/auth-state.json` volvieron a su estado inicial.
- **Safari:** no disponible en el entorno. No se usó WebKitGTK como sustituto
  porque no es Safari; la verificación cruzada se completó con Chromium y
  Firefox.
- **Pruebas automatizadas:** no se incorporaron. Toda la verificación es
  manual y se apoya en `npm run seed:verify` para el dataset.

### Comprobaciones técnicas

| Comando | Resultado |
| :--- | :--- |
| `npm run typecheck` | Pasa sin errores |
| `npm run lint` | Pasa sin errores |
| `npm run build` | Pasa; 13 rutas generadas y proxy compilado |
| `npm run seed:verify` | Pasa; 30 registros del seed, 15 ECG, 15 EEG, 9 patologías y 4 grupos etarios |
| `npm start` + `GET /` | Responde `200` en el build de producción |
| `GET /catalog` | Responde `200` con 30 tarjetas únicas (`data-signal-id`) |

### Plan de verificación manual ejecutado

| Flujo | Procedimiento | Resultado |
| :--- | :--- | :--- |
| Arranque y build | `npm run build`, `npm start`, `GET /` y `GET /catalog` | **Pasa:** build sin errores; home y catálogo responden `200` |
| Consulta pública | `GET /`, `/catalog`, `/signals/ecg-01` y `/demo` sin cookie | **Pasa:** las cuatro responden `200`; no hay redirección al login |
| Dataset de 30 EDF | `npm run seed:verify` y conteo de tarjetas del catálogo público | **Pasa:** 30 registros únicos, 15 ECG y 15 EEG |
| Búsqueda y filtros | `?q=fibrilacion`, `?type=EEG`, `?type=ECG&ageGroup=Pediatría`, `?pathology=Descarga epileptiforme` | **Pasa:** 2, 15, 4 y 4 resultados respectivamente |
| Orden y estado vacío | `sort=recent`, `sort=oldest`, `sort=name` y `q=zzzz` | **Pasa:** primero `eeg-15`, `ecg-01` y `ecg-06`; el estado vacío muestra «Sin resultados» |
| Ficha y visor | `GET /signals/ecg-01` y `GET /signals/eeg-02` | **Pasa:** ficha completa; visor con 3 canales y 19 canales respectivamente |
| Login y roles | Login real de `admin` y `consultor`; acceso a `/admin`, `/admin/signals`, `/admin/upload` y edición | **Pasa:** Administrador `200`; Consultor `403`; anónimo `307` al login |
| Expiración de sesión | Servidor con `AUTH_ADMIN_TIMEOUT_MINUTES=0.02`; acceso inmediato y a los 2 s | **Pasa:** `200` inmediato; luego `307` a `/login?expired=1` y cookie eliminada |
| Bloqueo por intentos fallidos | Cinco intentos incorrectos con `consultor` y luego la contraseña correcta | **Pasa:** el quinto intento bloquea 15 minutos y la contraseña correcta sigue bloqueada |
| Cierre de sesión | Botón «Cerrar sesión» y nuevo acceso a `/admin` | **Pasa:** vuelve a `/`; `/admin` termina en `/login?next=%2Fadmin` |
| Cookie manipulada | Firma alterada en `biosignal_session` y `GET /admin` | **Pasa:** `307` al login; la sesión no se acepta |
| Sin registro ni recuperación | `GET /register`, `/forgot-password` y `/reset-password` | **Pasa:** los tres responden `404` |
| Visualizador: render, paneo, zoom y canales | Arrastre, rueda, flechas, zoom X, presets de 25 mm/s y 10 mm/mV, «Solo», casillas y reordenamiento | **Pasa:** render multicanal, ventana y ganancias cambian; 12 → 11 → 1 canales y vuelta a 12 |
| Rendimiento del visualizador | 1,2 s de eventos continuos en ECG de 12 canales, EEG de 19, 21 y 32 canales | **Pasa:** 61,1–61,2 FPS en Chromium; 60,5 FPS en Firefox con 12 canales |
| Carga válida | Carga real de un EDF sintético desde `/admin/upload` | **Pasa:** «Carga completada» en 121 ms; registro activo en el catálogo |
| Validación de extensión | Intento de carga de `qa-invalid.txt` | **Pasa:** «El archivo debe tener extensión .edf o .edf+.»; el campo queda vacío |
| Validación de cabecera | Intento de carga de 600 bytes con extensión `.edf` | **Pasa:** rechazo con el mensaje del parser; no se crea archivo ni registro |
| Sanitización | Parseo del EDF cargado y comparación con el archivo de origen | **Pasa:** paciente `X`, registro genérico, transductor `Sanitized`, prefilter `None`, 0 anotaciones TAL y muestras digitales idénticas |
| Edición de metadatos | Cambio de nombre desde `/admin/signals/ecg-15/edit` | **Pasa:** «Los metadatos se guardaron correctamente» y el catálogo refleja el cambio |
| Baja lógica | Modal de confirmación con checkbox y envío | **Pasa:** el público recibe `404`; el Administrador sigue viendo la ficha con `200` |
| Restauración | Botón «Restaurar» en la papelera administrativa | **Pasa:** la señal vuelve a estar activa y el público recibe `200` |
| Auditoría | Revisión de `data/audit.log.json` después de las operaciones | **Pasa:** se registran `auth.login`, `auth.lock`, `auth.logout`, `ingest.upload`, `signal.update`, `signal.delete`, `signal.restore` y `download.edf` |
| Descarga verificada | `GET /download/ecg-01` con Consultor y con Administrador | **Pasa:** `200`, `application/octet-stream` y `Content-Disposition: attachment` |
| Integridad SHA-256 | Comparación del archivo descargado con el catálogo y con `public/edf/ecg-01.edf` | **Pasa:** los tres hashes coinciden (`eba07736…`) |
| Hash incorrecto | Alteración temporal del hash del catálogo y descarga | **Pasa:** `307` a `?download=hash`; no se entrega el archivo; el catálogo se restauró |
| Descarga sin sesión | `GET /download/ecg-01` sin cookie | **Pasa:** `307` al login y evento de auditoría como denegado |
| Ruta de archivos segura | `GET /files/..%2F..%2Fdata%2Fauth-users.json` | **Pasa:** `400`; solo se aceptan nombres `.edf` simples |
| Demo pública | `GET /demo` sin cookie y conteo de tarjetas de catálogo | **Pasa:** `200`, «Visualizador interactivo» y 0 tarjetas de catálogo |
| Banner institucional | Inspección de `/` y `/demo` | **Pasa:** enlace al portal de admisiones con `target="_blank"` y `rel="noopener noreferrer"` |
| Responsive | Medición de `scrollWidth` a 375 px en rutas públicas y administrativas | **Pasa:** `scrollWidth = 375`; el visor muestra 2 canales por defecto |
| Accesibilidad y guía de diseño | Recorrido por teclado, foco visible, etiquetas y revisión de la guía | **Pasa:** se mantienen los resultados de la issue #13; sin cambios visuales ni de contraste |
| Cross-browser | Chromium 158 y Firefox 161 en home, catálogo, ficha, demo y visor | **Pasa:** render y canvas correctos; Firefox dibuja el visor de 12 canales a 60,5 FPS |
| Restauración final | `git checkout -- data`, eliminación del EDF de prueba y `npm run seed:verify` | **Pasa:** catálogo de 30 registros, sin archivos temporales |

### Rendimiento local

Mediciones sobre el build de producción, servidor local en caliente. TTIS se
aproximó desde el inicio de la navegación hasta que el contenido clave quedó
disponible (tarjetas del catálogo, ficha y canvas dibujado).

| Pantalla | TTIS aproximado (Chromium) | FCP (Chromium) | Carga (Firefox) |
| :--- | ---: | ---: | ---: |
| Home | 44 ms | 44 ms | 36 ms |
| Catálogo | 43 ms | 32 ms | 45 ms |
| Ficha `ecg-01` con visor | 77 ms | 32 ms | 41 ms |
| Ficha `eeg-02` con visor | 67 ms | 36 ms | 46 ms |
| Demo | 84 ms | 32 ms | 43 ms |
| Login | 42 ms | 40 ms | 34 ms |

| Escenario | Resultado |
| :--- | :--- |
| FPS con 12 canales (ECG `ecg-03`) | **61,1 FPS** en Chromium; **60,5 FPS** en Firefox |
| FPS con 19 canales (EEG `eeg-02`) | **61,2 FPS** en Chromium |
| FPS con 21 canales (EEG `eeg-15`) | **61,1 FPS** en Chromium |
| FPS con 32 canales (EEG `eeg-04`) | **61,1 FPS** en Chromium |
| Ingesta de un EDF de 16 KB desde la UI | **121 ms** de extremo a extremo (incluye validación, sanitización, escritura y actualización del catálogo) |
| Ingesta de un EDF de 38,1 MB (issue #9) | **176 ms**, referencia para archivos cercanos al límite de 50 MB |

No se garantizan estos valores fuera del entorno local: no hay medición de
carga concurrente, red real ni hardware de producción.

### Defectos encontrados

| ID | Descripción | Severidad | Estado |
| :--- | :--- | :--- | :--- |
| — | No se encontraron defectos críticos, bloqueantes ni funcionales abiertos. | — | Cerrado |

Observaciones que no son defectos:

- El visor carga el EDF completo en el navegador; por eso `/files/[filename]`
  sigue entregando bytes a quien consulta la ficha. Es la limitación aceptada
  de las issues #6 y #11, no una regresión de la QA.
- La verificación con Safari no se pudo ejecutar porque el entorno no dispone
  de macOS ni Safari. Se documenta como limitación de la evidencia.
- Durante la automatización de la QA, un selector de formulario tomó el
  formulario de cierre de sesión de la cabecera en las rutas administrativas.
  Se corrigió el script de prueba (selección del formulario que contiene el
  campo) y se repitieron las pruebas; el producto no se modificó por este
  hallazgo.

### Limitaciones explícitas del prototipo

- **Sin base de datos:** el catálogo vive en `data/catalog.json`.
- **Sin backend ni API separada:** solo Next.js, Server Components y Server
  Actions.
- **Sin TLS:** el prototipo se sirve por HTTP local; `AUTH_COOKIE_SECURE` debe
  activarse y hace falta HTTPS para un entorno real.
- **Sin 100 usuarios concurrentes:** no hay pruebas de carga ni garantía de
  concurrencia.
- **Sin 99,9 % de disponibilidad:** no hay despliegue productivo, balanceo,
  monitoreo ni alta disponibilidad.
- **Sin validez legal de la anonimización:** la sanitización es de prototipo;
  no certifica anonimización, no evalúa reidentificación y no debe usarse con
  datos personales reales.
- **Sin pruebas automatizadas:** la aceptación es manual y no reemplaza una
  suite de regresión.
- **Una sola instancia:** el filesystem local no es compartido ni escalable.
- **Sesión sin revocación server-side:** un token copiado sigue siendo válido
  hasta su expiración; el secreto HMAC por defecto es de demostración.
- **Safari no verificado:** solo se probaron Chromium 158 y Firefox 161.
- **Lighthouse solo en rutas públicas:** las rutas administrativas se
  verificaron manualmente con sesión, no con Lighthouse.
- **Demo de una sola señal:** la exploración completa se ofrece en el catálogo
  público.

### Criterios de aceptación de la issue

- [x] Todos los flujos del plan se ejecutaron y quedaron marcados como pasa.
- [x] No quedan defectos críticos o bloqueantes abiertos.
- [x] El dataset de 30 EDF se verificó desde el catálogo público.
- [x] Se adjuntan capturas de la verificación manual en
  `docs/evidencia-issue-14/`.
- [x] `docs/acceptance.md` enumera los límites del prototipo.
- [x] `npm run build` pasa y la verificación manual queda registrada.

### Evidencia visual

Las capturas se tomaron del build de producción. El registro «QA ingesta
final» y el archivo temporal se eliminaron después de la prueba; las capturas
de administración se conservan como evidencia del flujo.

- [Catálogo público con 30 señales (Chromium)](evidencia-issue-14/chromium-catalogo.png)
- [Ficha pública y visualizador `ecg-01` (Chromium)](evidencia-issue-14/chromium-ficha-ecg-01.png)
- [Demo pública (Chromium)](evidencia-issue-14/chromium-demo.png)
- [Ficha en móvil a 375 px (Chromium)](evidencia-issue-14/chromium-movil-ficha.png)
- [Formulario de ingesta (Chromium)](evidencia-issue-14/chromium-admin-carga.png)
- [Gestión de señales durante la ingesta de QA (Chromium)](evidencia-issue-14/chromium-admin-senales.png)
- [Resultado de la ingesta y sanitización (Chromium)](evidencia-issue-14/chromium-ingesta-resultado.png)
- [Catálogo público con 30 señales (Firefox)](evidencia-issue-14/firefox-catalogo.png)
- [Visualizador en Firefox](evidencia-issue-14/firefox-visualizador.png)
- [Ficha en móvil a 375 px (Firefox)](evidencia-issue-14/firefox-movil.png)

![Catálogo público verificado en Chromium](evidencia-issue-14/chromium-catalogo.png)

![Ficha pública y visualizador de ECG en Chromium](evidencia-issue-14/chromium-ficha-ecg-01.png)

![Visualizador verificado en Firefox](evidencia-issue-14/firefox-visualizador.png)

### Conclusión

El prototipo es coherente con el alcance académico: los flujos principales
funcionan de punta a punta en local, el dataset de 30 EDF queda verificado y no
quedan defectos críticos abiertos. La QA no certifica el producto ni sustituye
las limitaciones declaradas: sigue siendo un prototipo local, sin backend, sin
base de datos, sin TLS, sin pruebas automatizadas y con anonimización de
demostración.
