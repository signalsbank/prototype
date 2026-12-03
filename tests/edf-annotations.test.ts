import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEdf } from "../lib/edf/parser";
import { buildEdfFixture, tal, talRegion } from "./helpers/edf-fixtures";

function joinRegions(...regions: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(
    regions.reduce((total, region) => total + region.length, 0),
  );
  let offset = 0;
  for (const region of regions) {
    result.set(region, offset);
    offset += region.length;
  }
  return result;
}

type AnnotationTuple = [number, number | null, string, number, number];

function tuples(
  annotations: ReturnType<ReturnType<typeof parseEdf>["getAnnotations"]>,
): AnnotationTuple[] {
  return annotations.map((annotation) => [
    annotation.onsetSeconds,
    annotation.durationSeconds,
    annotation.text,
    annotation.recordIndex,
    annotation.signalIndex,
  ]);
}

test("detecta EDF+ y lee anotaciones TAL de todos los canales y registros", () => {
  const firstChannel = joinRegions(
    talRegion(
      [
        tal("+0"),
        tal("+1.25", ["Inicio"], "0.5"),
        tal("+2", ["A", "B"]),
      ],
      48,
    ),
    talRegion([tal("+1"), tal("+3.5", ["Evento"])], 48),
  );
  const secondChannel = joinRegions(
    talRegion([tal("+1", ["Segunda"])], 32),
    talRegion([tal("+4", ["Final"])], 32),
  );

  const edf = parseEdf(
    buildEdfFixture({
      signals: [
        { label: "I", samplesPerRecord: 8 },
        { label: "EDF Annotations", samplesPerRecord: 48, dimension: "", transducer: "", prefilter: "" },
        { label: "EDF Annotations", samplesPerRecord: 32, dimension: "", transducer: "", prefilter: "" },
      ],
      records: 2,
      reserved: "EDF+C",
      channels: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
        firstChannel,
        secondChannel,
      ],
    }),
  );

  assert.equal(edf.header.isEdfPlus, true);
  assert.equal(edf.header.edfPlusType, "C");
  assert.equal(edf.header.annotationSignalIndex, 1);
  assert.deepEqual(edf.header.annotationSignalIndices, [1, 2]);
  assert.deepEqual(edf.header.signals.map((signal) => signal.isAnnotation), [
    false,
    true,
    true,
  ]);

  assert.deepEqual(tuples(edf.getAnnotations()), [
    [1.25, 0.5, "Inicio", 0, 1],
    [2, null, "A", 0, 1],
    [2, null, "B", 0, 1],
    [1, null, "Segunda", 0, 2],
    [3.5, null, "Evento", 1, 1],
    [4, null, "Final", 1, 2],
  ]);
  assert.deepEqual(edf.getRecordOnsetsSeconds(), [0, 1]);
});

test("descarta padding y TALs malformados sin perder los válidos", () => {
  const encoder = new TextEncoder();
  const malformed = encoder.encode("malformed\0");
  const region = talRegion([malformed, tal("+0"), tal("+7", ["Válido"])], 32);

  const edf = parseEdf(
    buildEdfFixture({
      signals: [
        { label: "I", samplesPerRecord: 4 },
        { label: "EDF Annotations", samplesPerRecord: 32 },
      ],
      records: 1,
      reserved: "EDF+C",
      channels: [[0, 1, 2, 3], region],
    }),
  );

  assert.deepEqual(tuples(edf.getAnnotations()), [[7, null, "Válido", 0, 1]]);
});

test("decodifica texto UTF-8 en las anotaciones", () => {
  const region = talRegion([tal("+0"), tal("+1", ["Señal café"])], 32);
  const edf = parseEdf(
    buildEdfFixture({
      signals: [
        { label: "I", samplesPerRecord: 4 },
        { label: "EDF Annotations", samplesPerRecord: 32 },
      ],
      records: 1,
      reserved: "EDF+C",
      channels: [[0, 1, 2, 3], region],
    }),
  );

  assert.equal(edf.getAnnotations()[0].text, "Señal café");
});

test("EDF+D con cantidad de registros -1 usa el timekeeping para derivar el cantidad", () => {
  const region = joinRegions(
    talRegion([tal("+0"), tal("+2", ["Primero"])], 32),
    talRegion([tal("+5"), tal("+6", ["Segundo"])], 32),
  );
  const edf = parseEdf(
    buildEdfFixture({
      signals: [
        { label: "I", samplesPerRecord: 4 },
        { label: "EDF Annotations", samplesPerRecord: 32 },
      ],
      records: 2,
      reserved: "EDF+D",
      declaredRecords: -1,
      channels: [[0, 1, 2, 3, 4, 5, 6, 7], region],
    }),
  );

  assert.equal(edf.header.isEdfPlus, true);
  assert.equal(edf.header.edfPlusType, "D");
  assert.equal(edf.header.declaredNumberOfRecords, -1);
  assert.equal(edf.header.numberOfRecords, 2);
  assert.equal(edf.header.durationSeconds, 2);
  assert.deepEqual(edf.getRecordOnsetsSeconds(), [0, 5]);
  assert.deepEqual(tuples(edf.getAnnotations()), [
    [2, null, "Primero", 0, 1],
    [6, null, "Segundo", 1, 1],
  ]);
});

test("una marca EDF+ sin canal de anotaciones no devuelve anotaciones", () => {
  const edf = parseEdf(
    buildEdfFixture({
      signals: [{ label: "I", samplesPerRecord: 4 }],
      records: 1,
      reserved: "EDF+C",
      channels: [[0, 1, 2, 3]],
    }),
  );

  assert.equal(edf.header.isEdfPlus, true);
  assert.equal(edf.header.annotationSignalIndex, null);
  assert.deepEqual(edf.getAnnotations(), []);
});
