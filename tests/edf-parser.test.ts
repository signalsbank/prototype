import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEdf, parseEdfHeader } from "../lib/edf/parser";
import { buildEdfFixture } from "./helpers/edf-fixtures";

function fixture(): Buffer {
  return buildEdfFixture({
    signals: [
      {
        label: "I",
        samplesPerRecord: 4,
        physicalMin: -1000,
        physicalMax: 1000,
      },
      {
        label: "II",
        samplesPerRecord: 4,
        physicalMin: -1000,
        physicalMax: 1000,
      },
    ],
    records: 2,
    recordDurationSeconds: 1,
    channels: [
      [0, 1000, -1000, 0, 1, 2, 3, 4],
      [10, 20, 30, 40, 50, 60, 70, 80],
    ],
  });
}

test("parseEdfHeader expone la cabecera y los metadatos de señal", () => {
  const header = parseEdfHeader(fixture());

  assert.equal(header.version, "0");
  assert.equal(header.patientId, "X");
  assert.equal(header.recordingId, "Synthetic fixture");
  assert.equal(header.startDate, "01.01.26");
  assert.equal(header.startTime, "00.00.00");
  assert.equal(header.numberOfSignals, 2);
  assert.equal(header.numberOfRecords, 2);
  assert.equal(header.declaredNumberOfRecords, 2);
  assert.equal(header.recordDurationSeconds, 1);
  assert.equal(header.durationSeconds, 2);
  assert.equal(header.headerBytes, 256 + 2 * 256);
  assert.equal(header.isEdfPlus, false);
  assert.equal(header.edfPlusType, null);
  assert.equal(header.annotationSignalIndex, null);

  assert.deepEqual(
    header.signals.map((signal) => signal.label),
    ["I", "II"],
  );
  assert.equal(header.signals[0].sampleRate, 4);
  assert.equal(header.signals[0].byteOffsetInRecord, 0);
  assert.equal(header.signals[1].byteOffsetInRecord, 8);
  assert.equal(header.signals[1].physicalDimension, "uV");
});

test("getDigitalSamples devuelve muestras de todos los registros y permite rangos", () => {
  const edf = parseEdf(fixture());

  assert.equal(edf.getSampleCount(0), 8);
  assert.deepEqual([...edf.getDigitalSamples(0)], [0, 1000, -1000, 0, 1, 2, 3, 4]);
  assert.deepEqual([...edf.getDigitalSamples("II")], [10, 20, 30, 40, 50, 60, 70, 80]);
  assert.deepEqual([...edf.getDigitalSamples(0, 2, 4)], [-1000, 0, 1, 2]);
  assert.deepEqual([...edf.getDigitalSamples("II", 5, 2)], [60, 70]);
  assert.equal(edf.getDigitalSample(0, 7), 4);
  assert.deepEqual([...edf.getDigitalSamples(0, 8)], []);
});

test("toPhysical y getPhysicalSamples aplican los rangos de la cabecera", () => {
  const edf = parseEdf(fixture());

  assert.equal(edf.toPhysical(0, -32768), -1000);
  assert.equal(edf.toPhysical(0, 32767), 1000);
  assert.ok(
    Math.abs(
      edf.toPhysical(0, 0) + 1000 - (32768 * 2000) / 65535,
    ) < 1e-9,
  );

  const physical = edf.getPhysicalSamples(0, 0, 3);
  assert.equal(physical.length, 3);
  assert.equal(physical[0], edf.toPhysical(0, 0));
  assert.equal(physical[1], edf.toPhysical(0, 1000));
  assert.equal(physical[2], edf.toPhysical(0, -1000));
  assert.equal(edf.getPhysicalSample(0, 4), edf.toPhysical(0, 1));

  for (const value of edf.getPhysicalSamples(0)) {
    assert.ok(value >= -1000 && value <= 1000);
  }
});

test("acepta ArrayBuffer y Uint8Array con desplazamiento", () => {
  const buffer = fixture();
  const edfFromBuffer = parseEdf(buffer);
  const edfFromArrayBuffer = parseEdf(
    buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength,
    ) as ArrayBuffer,
  );
  const padded = new Uint8Array(buffer.length + 7);
  padded.set(buffer, 7);
  const edfFromView = parseEdf(padded.subarray(7, 7 + buffer.length));

  assert.deepEqual(
    [...edfFromBuffer.getDigitalSamples(0)],
    [...edfFromArrayBuffer.getDigitalSamples(0)],
  );
  assert.deepEqual(
    [...edfFromBuffer.getDigitalSamples(0)],
    [...edfFromView.getDigitalSamples(0)],
  );
});

test("un EDF sin canal TAL no devuelve anotaciones", () => {
  const edf = parseEdf(fixture());
  assert.deepEqual(edf.getAnnotations(), []);
  assert.deepEqual(edf.getRecordOnsetsSeconds(), [0, 1]);
});

test("getSignal resuelve señales por índice y por etiqueta", () => {
  const edf = parseEdf(fixture());
  assert.equal(edf.getSignal(0).label, "I");
  assert.equal(edf.getSignal("II").index, 1);
  assert.throws(() => edf.getSignal("V1"), RangeError);
  assert.throws(() => edf.getDigitalSamples(0, 7, 2), RangeError);
});
