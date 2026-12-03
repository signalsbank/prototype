/** Tipos públicos del parser EDF/EDF+. */

export type EdfInput = ArrayBuffer | ArrayBufferView;

/** Una señal puede referenciarse por índice, etiqueta o cabecera ya resuelta. */
export type EdfSignalRef = number | string | EdfSignalHeader;

export type EdfSignalHeader = {
  index: number;
  label: string;
  transducer: string;
  physicalDimension: string;
  physicalMin: number;
  physicalMax: number;
  digitalMin: number;
  digitalMax: number;
  prefilter: string;
  samplesPerRecord: number;
  /** Muestras por segundo dentro de un registro. */
  sampleRate: number;
  reserved: string;
  /** Byte inicial de la señal dentro de cada registro de datos. */
  byteOffsetInRecord: number;
  /** true cuando la etiqueta es "EDF Annotations". */
  isAnnotation: boolean;
};

export type EdfHeader = {
  /** Campo de versión; los archivos EDF/EDF+ válidos usan "0". */
  version: string;
  patientId: string;
  recordingId: string;
  startDate: string;
  startTime: string;
  headerBytes: number;
  reserved: string;
  /** Valor crudo del campo (puede ser -1 en EDF+). */
  declaredNumberOfRecords: number;
  /** Cantidad de registros resuelta (derivada del tamaño si era -1). */
  numberOfRecords: number;
  recordDurationSeconds: number;
  numberOfSignals: number;
  durationSeconds: number;
  isEdfPlus: boolean;
  edfPlusType: "C" | "D" | null;
  signals: EdfSignalHeader[];
  annotationSignalIndex: number | null;
  annotationSignalIndices: number[];
};

export type EdfAnnotation = {
  /** Segundos desde la fecha/hora de inicio declarada en la cabecera. */
  onsetSeconds: number;
  /** null cuando el TAL no especifica duración. */
  durationSeconds: number | null;
  text: string;
  recordIndex: number;
  signalIndex: number;
};

export type EdfFile = {
  header: EdfHeader;

  getSignal(indexOrLabel: EdfSignalRef): EdfSignalHeader;
  getSampleCount(indexOrLabel: EdfSignalRef): number;

  getDigitalSamples(
    indexOrLabel: EdfSignalRef,
    startSample?: number,
    count?: number,
  ): Int16Array;
  getDigitalSample(indexOrLabel: EdfSignalRef, sampleIndex: number): number;

  getPhysicalSamples(
    indexOrLabel: EdfSignalRef,
    startSample?: number,
    count?: number,
  ): Float64Array;
  getPhysicalSample(indexOrLabel: EdfSignalRef, sampleIndex: number): number;

  /** Convierte un valor digital a unidades físicas usando los rangos de cabecera. */
  toPhysical(indexOrLabel: EdfSignalRef, digitalValue: number): number;

  getAnnotations(): EdfAnnotation[];
  /** Inicio de cada registro según el TAL de timekeeping. */
  getRecordOnsetsSeconds(): number[];
};
