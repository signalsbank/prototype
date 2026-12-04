# `lib/edf` — parser EDF/EDF+

Módulo TypeScript puro para leer archivos EDF y EDF+ tanto en Node como en el
navegador. No usa `fs`, `Buffer` obligatorio ni módulos nativos: acepta
`ArrayBuffer` o cualquier `ArrayBufferView`.

## API pública

```ts
import { parseEdf, parseEdfHeader } from "@/lib/edf/parser";
import type {
  EdfAnnotation,
  EdfFile,
  EdfHeader,
  EdfInput,
  EdfSignalHeader,
  EdfSignalRef,
} from "@/lib/edf/parser";
import { EdfParseError, type EdfErrorCode } from "@/lib/edf/errors";
```

### `parseEdfHeader(input: EdfInput): EdfHeader`

Parsea y valida la cabecera fija, las cabeceras de señal y el tamaño declarado
de los datos. No decodifica muestras ni anotaciones.

### `parseEdf(input: EdfInput): EdfFile`

Hace lo anterior y además expone acceso a muestras y anotaciones.

```ts
type EdfInput = ArrayBuffer | ArrayBufferView; // Buffer de Node es un Uint8Array
```

### `sanitizeEdf(input: EdfInput): SanitizedEdf`

Valida el archivo y devuelve una **copia** sanitizada sin modificar la entrada:

- Reemplaza el campo de paciente por `X` (nombre, documento, fecha de
  nacimiento, sexo e identificaciones locales).
- Reemplaza el identificador del registro por un texto genérico.
- Sanitiza transductores, prefiltros y campos reservados de las señales.
- Elimina el texto de todas las anotaciones TAL y reconstruye únicamente el TAL
  de *timekeeping* de cada registro para conservar los onsets de EDF+.
- Conserva las muestras digitales, las etiquetas, las unidades y los rangos.

```ts
import { sanitizeEdf } from "@/lib/edf/sanitizer";

const sanitized = sanitizeEdf(await readFile("public/edf/entrada.edf"));
console.log(sanitized.report.annotationsRemoved);
await writeFile("public/edf/sanitizada.edf", sanitized.bytes);
```

`report` informa los campos sanitizados, las anotaciones eliminadas y los
registros procesados. La sanitización es de prototipo: no es un proceso
certificado de anonimización.

## Tipos

### `EdfHeader`

| Campo | Descripción |
| :--- | :--- |
| `version` | Campo de versión. Los archivos válidos usan `"0"`. |
| `patientId`, `recordingId` | Campos de identificación de la cabecera. |
| `startDate`, `startTime` | Fecha y hora de inicio tal como figuran en el archivo. |
| `headerBytes` | Tamaño total de la cabecera (`256 + 256 * numberOfSignals`). |
| `reserved` | Campo reservado; en EDF+ contiene `EDF+C` o `EDF+D`. |
| `declaredNumberOfRecords` | Valor crudo del campo. Puede ser `-1` en EDF+. |
| `numberOfRecords` | Cantidad resuelta de registros. |
| `recordDurationSeconds` | Duración de un registro. |
| `numberOfSignals` | Cantidad de señales. |
| `durationSeconds` | `numberOfRecords * recordDurationSeconds`. |
| `isEdfPlus`, `edfPlusType` | Detección de EDF+ y tipo `C` (continuo) o `D` (discontinuo). |
| `signals` | Metadatos de cada señal, en orden de archivo. |
| `annotationSignalIndex`, `annotationSignalIndices` | Índices de los canales `EDF Annotations`. |

### `EdfSignalHeader`

`index`, `label`, `transducer`, `physicalDimension`, `physicalMin`,
`physicalMax`, `digitalMin`, `digitalMax`, `prefilter`, `samplesPerRecord`,
`sampleRate`, `reserved`, `byteOffsetInRecord` e `isAnnotation`.

`sampleRate` se calcula como `samplesPerRecord / recordDurationSeconds`.
`byteOffsetInRecord` es el byte inicial de la señal dentro de cada registro.

### `EdfFile`

| Método | Descripción |
| :--- | :--- |
| `getSignal(indiceOEtiqueta)` | Devuelve la cabecera de una señal. |
| `getSampleCount(indiceOEtiqueta)` | Muestras totales de la señal. |
| `getDigitalSamples(señal, inicio?, cantidad?)` | `Int16Array` con muestras digitales. |
| `getDigitalSample(señal, índice)` | Una muestra digital. |
| `getPhysicalSamples(señal, inicio?, cantidad?)` | `Float64Array` en unidades físicas. |
| `getPhysicalSample(señal, índice)` | Una muestra física. |
| `toPhysical(señal, digital)` | Convierte un valor digital a físico. |
| `getAnnotations()` | Anotaciones TAL de todos los canales y registros. |
| `getRecordOnsetsSeconds()` | Inicio de cada registro según el TAL de *timekeeping*. |

Los métodos de acceso aceptan un `EdfSignalRef`: el índice numérico, la etiqueta
exacta o la cabecera de señal ya resuelta. Los rangos de muestras son
`[inicio, inicio + cantidad)`; si se omite `cantidad`, se devuelve el canal
completo.

## Conversión digital → físico

```ts
physical = physicalMin
  + ((digital - digitalMin) * (physicalMax - physicalMin))
  / (digitalMax - digitalMin);
```

No se recorta el resultado: una muestra fuera del rango digital declarado se
extrapola.

## Anotaciones TAL

Los canales con etiqueta exacta `EDF Annotations` se identifican
automáticamente y se marcan con `isAnnotation: true`. Cada registro contiene
una región de bytes con TALs:

```text
TAL      = Onset [ 0x15 Duration ] 0x14 *( Texto 0x14 ) 0x00
Onset    = ("+" / "-") DIGIT+ [ "." DIGIT+ ]
Duration = DIGIT+ [ "." DIGIT+ ]
```

- `onsetSeconds` se mide desde la fecha/hora de inicio declarada en la cabecera.
- `durationSeconds` es `null` si el TAL no incluye duración.
- Un TAL con varios textos genera varias `EdfAnnotation` con el mismo onset.
- El primer TAL del primer canal de anotaciones de cada registro es de
  *timekeeping*: no se expone como anotación y se usa para
  `getRecordOnsetsSeconds()`.
- Los TALs malformados se descartan; no invalidan el archivo.
- El texto se decodiza como UTF-8, con fallback a latin1.

`getAnnotations()` devuelve las anotaciones en orden de registro, canal y texto.

## Errores

Todas las fallas de validación lanzan `EdfParseError` con un `code` tipado y un
mensaje en español:

```ts
try {
  const edf = parseEdf(bytes);
} catch (error) {
  if (error instanceof EdfParseError) {
    console.error(error.code, error.message, error.offset);
  } else {
    throw error;
  }
}
```

Códigos: `INVALID_INPUT`, `INVALID_MAGIC_BYTES`, `TRUNCATED_HEADER`,
`INVALID_NUMBER`, `INVALID_SIGNAL_COUNT`, `INVALID_HEADER_SIZE`,
`INVALID_RECORD_COUNT`, `INVALID_RECORD_DURATION`,
`INVALID_SAMPLES_PER_RECORD`, `INVALID_CALIBRATION`, `INVALID_EDF_PLUS`,
`DATA_SIZE_MISMATCH`, `SIGNAL_NOT_FOUND` e `INVALID_SAMPLE_RANGE`.

Los dos últimos corresponden al uso de la API (señal o rango inexistente) y se
lanzan como `RangeError`.

## Ejemplos

### Navegador

```ts
const response = await fetch("/files/ecg-01.edf");
const edf = parseEdf(await response.arrayBuffer());

const canal = edf.header.signals[0];
const primerosDosSegundos = edf.getPhysicalSamples(
  canal,
  0,
  canal.sampleRate * 2,
);
const eventos = edf.getAnnotations();
```

### Node

```ts
import { readFile } from "node:fs/promises";
import { parseEdf } from "@/lib/edf/parser";

const edf = parseEdf(await readFile("public/edf/eeg-01.edf"));
console.log(edf.header.durationSeconds, edf.header.signals.length);
```

## Limitaciones

- El parser no escribe EDF; `edf/writer.ts` genera archivos nuevos y
  `edf/sanitizer.ts` reescribe una copia preservando las muestras.
- No se soportan BDF/BDF+, CSV, JSON ni MATLAB.
- No se admiten EDF+ con duración de registro `0` (sin señales ordinarias).
- En EDF+D con `-1`, la cantidad de registros se deriva del tamaño del archivo;
  los inicios reales se obtienen del TAL de *timekeeping*.
- El parser conserva una vista sobre el buffer original: quien lo llama no debe
  modificarlo mientras usa el resultado.
