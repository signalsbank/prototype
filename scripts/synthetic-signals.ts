/**
 * Generadores determinísticos de señales sintéticas.
 *
 * No usan Math.random ni Date.now: la misma especificación produce siempre
 * las mismas muestras.
 */

export type GeneratedSignal = {
  labels: string[];
  data: number[][];
  physicalMin: number;
  physicalMax: number;
  dimension: string;
};

export type EcgOptions = {
  id: string;
  channels: number;
  sampleRate: number;
  durationSeconds: number;
  heartRate: number;
  pathology: string;
};

export type EegOptions = {
  id: string;
  channels: number;
  sampleRate: number;
  durationSeconds: number;
  pathology: string;
};

const ECG_LABELS = [
  "I",
  "II",
  "III",
  "aVR",
  "aVL",
  "aVF",
  "V1",
  "V2",
  "V3",
  "V4",
  "V5",
  "V6",
] as const;

const ECG_GAINS = [
  0.8, 1, 0.45, -0.7, 0.35, 0.6, -0.25, 0.35, 0.7, 0.95, 0.85, 0.7,
] as const;

const EEG_10_20 = [
  "Fp1",
  "Fp2",
  "F7",
  "F3",
  "Fz",
  "F4",
  "F8",
  "T3",
  "C3",
  "Cz",
  "C4",
  "T4",
  "T5",
  "P3",
  "Pz",
  "P4",
  "T6",
  "O1",
  "O2",
];

const EEG_8 = ["Fp1", "Fp2", "C3", "C4", "P3", "P4", "O1", "O2"];
const EEG_21 = [...EEG_10_20, "A1", "A2"];
const EEG_32 = [
  ...EEG_10_20,
  "FC5",
  "FC1",
  "FC2",
  "FC6",
  "CP5",
  "CP1",
  "CP2",
  "CP6",
  "FT7",
  "FT8",
  "TP7",
  "TP8",
  "AFz",
];

export function ecgLabels(count: number): string[] {
  if (count !== 3 && count !== 6 && count !== 12) {
    throw new Error(`Cantidad de derivaciones ECG no soportada: ${count}.`);
  }
  return ECG_LABELS.slice(0, count);
}

export function eegLabels(count: number): string[] {
  switch (count) {
    case 8:
      return [...EEG_8];
    case 19:
      return [...EEG_10_20];
    case 21:
      return [...EEG_21];
    case 32:
      return [...EEG_32];
    default:
      throw new Error(`Cantidad de canales EEG no soportada: ${count}.`);
  }
}

function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(x: number, center: number, width: number): number {
  const distance = (x - center) / width;
  return Math.exp(-0.5 * distance * distance);
}

export function generateEcg(options: EcgOptions): GeneratedSignal {
  const random = mulberry32(hashString(`${options.id}:ecg`));
  const labels = ecgLabels(options.channels);
  const sampleCount = Math.round(options.sampleRate * options.durationSeconds);
  const data = labels.map(() => new Array<number>(sampleCount));

  const basePeriod = 60 / options.heartRate;
  const pathology = options.pathology.toLowerCase();
  const irregular = pathology.includes("fibrilación");
  const noPWave = irregular;
  const stElevation = pathology.includes("st") ? 0.12 : 0;

  let beatStart = 0;
  let period = basePeriod;

  for (let sample = 0; sample < sampleCount; sample += 1) {
    const time = sample / options.sampleRate;
    if (time >= beatStart + period) {
      beatStart += period;
      period = basePeriod + (irregular ? (random() - 0.5) * 0.25 : 0);
    }

    const phase = (time - beatStart) / period;
    let base = 0;
    if (!noPWave) base += 0.12 * gaussian(phase, 0.15, 0.03);
    base += -0.18 * gaussian(phase, 0.24, 0.009);
    base += 1.05 * gaussian(phase, 0.265, 0.011);
    base += -0.28 * gaussian(phase, 0.29, 0.009);
    base += 0.28 * gaussian(phase, 0.52, 0.055);
    base += stElevation * gaussian(phase, 0.38, 0.08);

    const wander = 0.06 * Math.sin(2 * Math.PI * 0.25 * time + 0.4);

    for (let channel = 0; channel < labels.length; channel += 1) {
      const gain = ECG_GAINS[channel] ?? 0.5;
      data[channel][sample] =
        gain * base +
        (channel % 2 === 0 ? wander : -wander) +
        (random() - 0.5) * 0.02;
    }
  }

  return {
    labels,
    data,
    physicalMin: -5,
    physicalMax: 5,
    dimension: "mV",
  };
}

export function generateEeg(options: EegOptions): GeneratedSignal {
  const random = mulberry32(hashString(`${options.id}:eeg`));
  const labels = eegLabels(options.channels);
  const sampleCount = Math.round(options.sampleRate * options.durationSeconds);
  const data = labels.map(() => new Array<number>(sampleCount));

  const pathology = options.pathology.toLowerCase();
  const slow = pathology.includes("enlentecimiento");
  const epileptic = pathology.includes("epileptiforme");
  const sleep = pathology.includes("sueño");

  const alphaAmplitude = slow ? 6 : 18;
  const betaAmplitude = slow ? 3 : 8;
  const thetaAmplitude = slow ? 16 : 6;
  const deltaAmplitude = slow ? 10 : 3;

  const phases = labels.map(() => random() * Math.PI * 2);

  for (let channel = 0; channel < labels.length; channel += 1) {
    const phase = phases[channel];
    for (let sample = 0; sample < sampleCount; sample += 1) {
      const time = sample / options.sampleRate;
      let value = 0;
      value += alphaAmplitude * Math.sin(2 * Math.PI * 10 * time + phase);
      value += betaAmplitude * Math.sin(2 * Math.PI * 19 * time + phase * 1.7);
      value += thetaAmplitude * Math.sin(2 * Math.PI * 6 * time + phase * 0.6);
      value += deltaAmplitude * Math.sin(2 * Math.PI * 2.5 * time + phase * 0.3);

      if (sleep) {
        const spindle = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.7 * time);
        value += 12 * spindle * Math.sin(2 * Math.PI * 13 * time + phase);
      }

      if (epileptic) {
        const cycle = time % (1 / 0.35);
        if (cycle < 0.05) {
          value += 55 * gaussian(cycle, 0.025, 0.008);
        }
      }

      value += (random() - 0.5) * 5;
      data[channel][sample] = value;
    }
  }

  return {
    labels,
    data,
    physicalMin: -100,
    physicalMax: 100,
    dimension: "uV",
  };
}
