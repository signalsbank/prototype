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
externas.

## Comandos

```bash
npm install       # instala dependencias
npm run dev       # servidor de desarrollo en http://localhost:3000
npm run build     # build de producción
npm start         # sirve el build de producción
npm run lint      # ESLint
npm run typecheck # comprobación de tipos con TypeScript
npm test          # pruebas unitarias (parser EDF/EDF+)
npm run seed      # genera el dataset sintético y actualiza el catálogo
npm run seed:verify # verifica el dataset generado
```

## Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS 4** para estilos (configuración CSS-first en `app/globals.css`)
- **Server Components** para lecturas y **Server Actions** para escrituras
- Sin ORM, base de datos, backend separado ni llamadas a APIs de terceros

## Estructura

```
app/                    rutas, layouts, estilos y páginas
  layout.tsx            layout raíz: navegación, encabezado y pie
  page.tsx              home
  catalog/page.tsx      catálogo (placeholder)
  login/page.tsx        acceso (placeholder)
  not-found.tsx         página 404
  error.tsx             manejo básico de errores
components/             UI compartida (navegación, placeholders)
lib/                    lógica de negocio (ver lib/README.md)
  catalog.ts            esquema SignalRecord y acceso a data/catalog.json
  edf/writer.ts         escritor EDF mínimo
  edf/                  parser EDF/EDF+ (issue #3, documentado en lib/edf/README.md)
data/
  catalog.json          metadatos de las señales
  audit.log.json        registro de auditoría local
public/edf/             archivos EDF sanitizados, servidos en local
scripts/
  seed.ts               generador del dataset sintético
  synthetic-signals.ts  generadores determinísticos ECG/EEG
  verify-dataset.ts     verificación del dataset generado
```

## Arquitectura del prototipo

Todo el estado vive en archivos del repositorio. Las lecturas se hacen desde
Server Components leyendo `data/`, y las escrituras se harán mediante Server
Actions sobre el filesystem local. Las señales se sirven como archivos estáticos
desde `public/edf/`.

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
- **Sin servicios externos:** ni fuentes remotas, ni APIs de terceros, ni
  despliegue productivo.
- **Sin TLS, sin Docker y sin CI/CD.**
- **Datos sintéticos o anonimizados:** nunca datos personales reales.
- **Autenticación de demostración:** no es un sistema seguro de producción.
- **Una sola instancia:** el filesystem local no es compartido ni escalable.
- **Sin cumplimiento legal real:** la Ley 25.326 solo se demuestra en el flujo.
- **Sin umbrales productivos:** no se garantizan 100 usuarios concurrentes,
  99,9 % de disponibilidad, TLS 1.3 ni≥30 FPS.

## Estado del trabajo

| Issue | Alcance |
| :---- | :------ |
| #1 | Scaffold Next.js local-only y estructura base (completada) |
| #2 | Esquema de catálogo y generador de dataset EDF sintético (completada) |
| #3 | Parser EDF/EDF+ (completada) |
| #4 | Login, roles y sesión de demostración |
| #5 a #13 | Catálogo, ficha, visualizador, ingesta, administración, descarga, demo y UI |
| #14 | QA del prototipo |
