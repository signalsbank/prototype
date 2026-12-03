# `lib/` — módulos del prototipo

Esta carpeta concentra la lógica del prototipo. Todo el estado vive en archivos
del repositorio y las escrituras se hacen con Server Actions sobre el filesystem
local, sin dependencias externas.

| Módulo           | Responsabilidad                                                  | Estado / Issue |
| :--------------- | :--------------------------------------------------------------- | :------------- |
| `catalog.ts`     | Tipo `SignalRecord` y lectura/escritura de `data/catalog.json`   | Implementado en #2; usado en #5, #6, #10 |
| `edf/writer.ts`  | Escritor EDF mínimo, sin dependencias                            | Implementado en #2; reutilizable en #9 y #11 |
| `edf/parser.ts`  | Parser EDF/EDF+ (cabecera, señales y anotaciones TAL)            | Implementado en #3; ver `edf/README.md` |
| `auth.ts`        | Sesión de demostración y RBAC Admin/Consultor                    | Issue #4 |
| `audit.ts`       | Registro local de eventos en `data/audit.log.json`               | Issues #10 y #11 |

Los scripts de generación y verificación del dataset están en `scripts/` e
importan estos módulos por rutas relativas para poder ejecutarse con `tsx`.
