import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { readCatalog } from "../lib/catalog";
import { parseEdf } from "../lib/edf/parser";

const SEED_PATTERN = /^(ecg|eeg)-\d{2}$/;

test("parsea los 30 EDF del dataset y coincide con el catálogo", async () => {
  const catalog = (await readCatalog()).filter((record) =>
    SEED_PATTERN.test(record.id),
  );
  assert.equal(catalog.length, 30);

  for (const record of catalog) {
    const bytes = await readFile(
      path.join(process.cwd(), "public", "edf", record.filename),
    );
    const edf = parseEdf(bytes);

    assert.equal(
      edf.header.numberOfSignals,
      record.channels,
      `${record.filename}: canales`,
    );
    assert.equal(
      edf.header.numberOfRecords,
      record.durationSeconds,
      `${record.filename}: registros`,
    );
    assert.equal(
      edf.header.durationSeconds,
      record.durationSeconds,
      `${record.filename}: duración`,
    );
    assert.equal(edf.header.recordDurationSeconds, 1, `${record.filename}: duración de registro`);
    assert.equal(edf.header.headerBytes, 256 + 256 * record.channels);
    assert.equal(edf.header.isEdfPlus, false);
    assert.equal(edf.header.annotationSignalIndex, null);

    for (const signal of edf.header.signals) {
      assert.notEqual(signal.label, "", `${record.filename}: etiqueta vacía`);
      assert.equal(
        signal.sampleRate,
        record.sampleRate,
        `${record.filename}: frecuencia de ${signal.label}`,
      );
      assert.equal(
        edf.getSampleCount(signal),
        record.sampleRate * record.durationSeconds,
        `${record.filename}: muestras de ${signal.label}`,
      );

      for (const digital of edf.getDigitalSamples(signal)) {
        assert.ok(
          digital >= signal.digitalMin && digital <= signal.digitalMax,
          `${record.filename}: muestra digital fuera de rango en ${signal.label}`,
        );
      }
      for (const physical of edf.getPhysicalSamples(signal)) {
        assert.ok(
          physical >= signal.physicalMin && physical <= signal.physicalMax,
          `${record.filename}: muestra física fuera de rango en ${signal.label}`,
        );
      }
    }
  }
});
