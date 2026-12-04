# `lib/` — módulos del prototipo

Esta carpeta concentra la lógica del prototipo. Todo el estado vive en archivos
del repositorio y las escrituras se hacen con Server Actions sobre el filesystem
local, sin dependencias externas.

| Módulo           | Responsabilidad                                                  | Estado / Issue |
| :--------------- | :--------------------------------------------------------------- | :------------- |
| `catalog.ts`     | Tipo `SignalRecord` y lectura/escritura de `data/catalog.json`   | Implementado en #2; usado en #5, #6, #9, #10 y #11 |
| `demo.ts`        | Selección de la señal demo y URL configurable de admisiones      | Implementado en #12 |
| `signal-metadata.ts` | Validación compartida de los metadatos académicos            | Implementado en #10 |
| `admin-signals.ts` | Edición, baja lógica y restauración con auditoría              | Implementado en #10 |
| `download.ts`    | Verificación SHA-256 y preparación de descargas auditadas        | Implementado en #11 |
| `ingest.ts`      | Validación, sanitización y alta de cargas EDF/EDF+               | Implementado en #9 |
| `edf/writer.ts`  | Escritor EDF mínimo, sin dependencias                            | Implementado en #2; reutilizable en #11 |
| `edf/parser.ts`  | Parser EDF/EDF+ (cabecera, señales y anotaciones TAL)            | Implementado en #3; ver `edf/README.md` |
| `edf/sanitizer.ts` | Reescritura de cabecera y eliminación de anotaciones TAL       | Implementado en #9 |
| `auth.ts`        | DAL de sesión, login/logout y RBAC Admin/Consultor               | Implementado en #4 |
| `auth-token.ts`  | Payload y firma HMAC de la cookie de sesión                      | Implementado en #4 |
| `auth-store.ts`  | Usuarios `scrypt` y estado de intentos/bloqueo                   | Implementado en #4 |
| `auth-routes.ts` | Política de rutas públicas y solo Admin                          | Implementado en #4 |
| `audit.ts`       | Registro local de eventos y helper `recordAuditEvent`            | Implementado en #4; ampliado en #10 y #11 |

Los scripts de generación y verificación del dataset están en `scripts/` e
importan estos módulos por rutas relativas para poder ejecutarse con `tsx`.
`scripts/hash-password.ts` genera los hashes de `data/auth-users.json`.

La consulta de señales (`/demo`, `/catalog`, `/signals/[id]`) es pública y no
exige sesión. La protección de rutas se centraliza en `proxy.ts` en la raíz
(Next.js 16 usa `proxy` en lugar de `middleware`). El proxy hace una comprobación
optimista de la cookie; la autorización real de las rutas `/admin/**` está en
`requireAdmin` y en cada Server Action. Las rutas con `instant = false` pueden
bloquear en servidor para devolver estados 403 correctos con Cache Components
activo.
