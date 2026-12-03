import assert from "node:assert/strict";
import { test } from "node:test";
import { EdfParseError, parseEdf } from "../lib/edf/parser";
import { buildEdfFixture, setAsciiField } from "./helpers/edf-fixtures";

import type { EdfErrorCode, EdfInput } from "../lib/edf/parser";

function fixture(): Buffer {
  return buildEdfFixture({
    signals: [{ label: "I", samplesPerRecord: 4 }],
    records: 2,
    channels: [[0, 1, 2, 3, 4, 5, 6, 7]],
  });
}

function expectEdfError(
  code: EdfErrorCode,
  operation: () => unknown,
): EdfParseError {
  let captured: EdfParseError | null = null;
  assert.throws(operation, (error: unknown) => {
    assert.ok(error instanceof EdfParseError);
    assert.equal(error.code, code);
    assert.ok(error.message.length > 10);
    captured = error;
    return true;
  });
  return captured!;
}

test("rechaza una entrada que no es bytes", () => {
  expectEdfError("INVALID_INPUT", () =>
    parseEdf("no soy un EDF" as unknown as EdfInput),
  );
});

test("rechaza cabecera fija truncada", () => {
  const error = expectEdfError("TRUNCATED_HEADER", () =>
    parseEdf(fixture().subarray(0, 200)),
  );
  assert.match(error.message, /truncada/);
});

test("rechaza cabecera de señales truncada", () => {
  expectEdfError("TRUNCATED_HEADER", () =>
    parseEdf(fixture().subarray(0, 300)),
  );
});

test("rechaza magic bytes inválidos", () => {
  const buffer = fixture();
  setAsciiField(buffer, 0, 8, "1");
  const error = expectEdfError("INVALID_MAGIC_BYTES", () => parseEdf(buffer));
  assert.match(error.message, /EDF/);
});

test("rechaza cantidad de señales inválida", () => {
  const zero = fixture();
  setAsciiField(zero, 252, 4, "0");
  expectEdfError("INVALID_SIGNAL_COUNT", () => parseEdf(zero));

  const fractional = fixture();
  setAsciiField(fractional, 252, 4, "1.5");
  expectEdfError("INVALID_SIGNAL_COUNT", () => parseEdf(fractional));

  const notANumber = fixture();
  setAsciiField(notANumber, 252, 4, "abc");
  expectEdfError("INVALID_NUMBER", () => parseEdf(notANumber));
});

test("rechaza tamaño de cabecera inconsistente", () => {
  const buffer = fixture();
  setAsciiField(buffer, 184, 8, "500");
  expectEdfError("INVALID_HEADER_SIZE", () => parseEdf(buffer));
});

test("rechaza duración de registro inválida", () => {
  const zero = fixture();
  setAsciiField(zero, 244, 8, "0");
  expectEdfError("INVALID_RECORD_DURATION", () => parseEdf(zero));

  const negative = fixture();
  setAsciiField(negative, 244, 8, "-1");
  expectEdfError("INVALID_RECORD_DURATION", () => parseEdf(negative));
});

test("rechaza cantidad de registros inválida", () => {
  const zero = fixture();
  setAsciiField(zero, 236, 8, "0");
  expectEdfError("INVALID_RECORD_COUNT", () => parseEdf(zero));

  const unfinished = fixture();
  setAsciiField(unfinished, 236, 8, "-1");
  expectEdfError("INVALID_RECORD_COUNT", () => parseEdf(unfinished));
});

test("rechaza muestras por registro inválidas", () => {
  const zero = fixture();
  setAsciiField(zero, 472, 8, "0");
  expectEdfError("INVALID_SAMPLES_PER_RECORD", () => parseEdf(zero));

  const fractional = fixture();
  setAsciiField(fractional, 472, 8, "1.5");
  expectEdfError("INVALID_SAMPLES_PER_RECORD", () => parseEdf(fractional));
});

test("rechaza rangos físicos y digitales inválidos", () => {
  const physical = fixture();
  setAsciiField(physical, 360, 8, "1");
  setAsciiField(physical, 368, 8, "1");
  expectEdfError("INVALID_CALIBRATION", () => parseEdf(physical));

  const digital = fixture();
  setAsciiField(digital, 376, 8, "0");
  setAsciiField(digital, 384, 8, "0");
  expectEdfError("INVALID_CALIBRATION", () => parseEdf(digital));
});

test("rechaza datos truncados o con bytes sobrantes", () => {
  expectEdfError("DATA_SIZE_MISMATCH", () =>
    parseEdf(fixture().subarray(0, fixture().length - 2)),
  );

  const buffer = fixture();
  expectEdfError("DATA_SIZE_MISMATCH", () =>
    parseEdf(Buffer.concat([buffer, Buffer.from([0x00])])),
  );
});

test("rechaza una marca EDF+ desconocida", () => {
  const buffer = fixture();
  setAsciiField(buffer, 192, 44, "EDF+X");
  expectEdfError("INVALID_EDF_PLUS", () => parseEdf(buffer));
});
