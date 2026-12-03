# `lib/` — módulos previstos

Esta carpeta concentra la lógica del prototipo. En la issue #1 solo se crea la
estructura; las implementaciones llegan con las issues siguientes:

| Módulo          | Responsabilidad prevista                                   | Issue |
| :-------------- | :--------------------------------------------------------- | :---- |
| `lib/edf/`      | Parser EDF/EDF+ (cabecera, señales y anotaciones TAL)      | #3    |
| `lib/catalog.ts`| Lectura y escritura de `data/catalog.json`                 | #2, #5, #6, #10 |
| `lib/auth.ts`   | Sesión de demostración y RBAC Admin/Consultor              | #4    |
| `lib/audit.ts`  | Registro local de eventos en `data/audit.log.json`         | #10, #11 |

No se agrega ninguna dependencia externa para estos módulos: el estado vive en
archivos del repositorio y las escrituras se hacen con Server Actions.
