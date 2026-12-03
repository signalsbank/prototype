"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  parseEdf,
  type EdfFile,
  type EdfSignalHeader,
} from "@/lib/edf/parser";
import { EdfParseError } from "@/lib/edf/errors";

const MAX_CHANNELS = 32;
const ROW_HEIGHT = 64;
const AXIS_HEIGHT = 32;
const WINDOW_OPTIONS = [5, 10] as const;

type SignalViewerProps = {
  src: string;
  title: string;
};

function formatSeconds(value: number): string {
  if (Number.isInteger(value)) return `${value} s`;
  return `${value.toFixed(1)} s`;
}

function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (context.measureText(text).width <= maxWidth) return text;

  let fitted = text;
  while (
    fitted.length > 1 &&
    context.measureText(`${fitted}…`).width > maxWidth
  ) {
    fitted = fitted.slice(0, -1);
  }
  return `${fitted}…`;
}

function drawViewer(
  canvas: HTMLCanvasElement,
  edf: EdfFile,
  channels: EdfSignalHeader[],
  visibleCount: number,
  width: number,
  windowStart: number,
  windowDuration: number,
): void {
  const visibleChannels = channels.slice(
    0,
    Math.min(visibleCount, channels.length),
  );
  if (width <= 0 || visibleChannels.length === 0) return;

  const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const height = visibleChannels.length * ROW_HEIGHT + AXIS_HEIGHT;
  canvas.width = Math.max(1, Math.floor(width * devicePixelRatio));
  canvas.height = Math.max(1, Math.floor(height * devicePixelRatio));
  canvas.style.height = `${height}px`;

  const context = canvas.getContext("2d");
  if (!context) return;

  context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  const gutter = width < 640 ? 76 : 104;
  const plotWidth = Math.max(1, width - gutter - 12);
  const rowsHeight = visibleChannels.length * ROW_HEIGHT;
  const tickStep = windowDuration <= 10 ? 1 : Math.ceil(windowDuration / 10);
  const firstTick = Math.ceil(windowStart / tickStep) * tickStep;

  for (let index = 0; index < visibleChannels.length; index += 1) {
    const top = index * ROW_HEIGHT;
    if (index % 2 === 1) {
      context.fillStyle = "#f8fafc";
      context.fillRect(0, top, width, ROW_HEIGHT);
    }

    context.strokeStyle = "#eef2f6";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(gutter, top + ROW_HEIGHT / 2);
    context.lineTo(width - 12, top + ROW_HEIGHT / 2);
    context.stroke();
  }

  // Grilla temporal compartida por todos los canales.
  context.strokeStyle = "#e5e7eb";
  context.lineWidth = 1;
  for (let tick = firstTick; tick <= windowStart + windowDuration; tick += tickStep) {
    const x = gutter + ((tick - windowStart) / windowDuration) * plotWidth;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, rowsHeight);
    context.stroke();
  }

  // Etiquetas de canal.
  for (let index = 0; index < visibleChannels.length; index += 1) {
    const channel = visibleChannels[index];
    const top = index * ROW_HEIGHT;

    context.fillStyle = "#ffffff";
    context.fillRect(0, top, gutter, ROW_HEIGHT);
    context.strokeStyle = "#e5e7eb";
    context.beginPath();
    context.moveTo(gutter, top);
    context.lineTo(gutter, top + ROW_HEIGHT);
    context.stroke();

    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillStyle = "#1f2933";
    context.font = "600 11px ui-sans-serif, system-ui, sans-serif";
    context.fillText(
      fitText(context, channel.label, gutter - 16),
      8,
      top + ROW_HEIGHT / 2 - 7,
    );
    context.fillStyle = "#5c6773";
    context.font = "10px ui-sans-serif, system-ui, sans-serif";
    context.fillText(
      fitText(context, channel.physicalDimension || "sin unidad", gutter - 16),
      8,
      top + ROW_HEIGHT / 2 + 9,
    );
  }

  // Señales.
  for (let index = 0; index < visibleChannels.length; index += 1) {
    const channel = visibleChannels[index];
    const top = index * ROW_HEIGHT;
    const padding = 10;
    const availableHeight = ROW_HEIGHT - padding * 2;
    const startSample = Math.max(
      0,
      Math.floor(windowStart * channel.sampleRate),
    );
    const endSample = Math.min(
      edf.getSampleCount(channel),
      Math.ceil((windowStart + windowDuration) * channel.sampleRate),
    );
    const sampleCount = endSample - startSample;
    if (sampleCount <= 0) continue;

    const samples = edf.getPhysicalSamples(channel, startSample, sampleCount);
    const step = Math.max(1, Math.ceil(samples.length / plotWidth));

    context.save();
    context.beginPath();
    context.rect(gutter, top, plotWidth, ROW_HEIGHT);
    context.clip();
    context.beginPath();

    let started = false;
    for (let sample = 0; sample < samples.length; sample += step) {
      const time = (startSample + sample) / channel.sampleRate;
      const x = gutter + ((time - windowStart) / windowDuration) * plotWidth;
      if (x < gutter || x > width - 12) continue;

      const normalized =
        (samples[sample] - channel.physicalMin) /
        (channel.physicalMax - channel.physicalMin);
      const clamped = Math.min(1, Math.max(0, normalized));
      const y = top + padding + (1 - clamped) * availableHeight;

      if (!started) {
        context.moveTo(x, y);
        started = true;
      } else {
        context.lineTo(x, y);
      }
    }

    if (started) {
      context.strokeStyle = "#1f4e79";
      context.lineWidth = 1;
      context.stroke();
    }
    context.restore();
  }

  // Regla de tiempo.
  context.strokeStyle = "#d8dee6";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(gutter, rowsHeight);
  context.lineTo(width - 12, rowsHeight);
  context.stroke();

  context.fillStyle = "#5c6773";
  context.font = "11px ui-sans-serif, system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (let tick = firstTick; tick <= windowStart + windowDuration; tick += tickStep) {
    const x = gutter + ((tick - windowStart) / windowDuration) * plotWidth;
    context.fillText(formatSeconds(tick), x, rowsHeight + AXIS_HEIGHT / 2);
  }
}

export function SignalViewer({ src, title }: SignalViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [edf, setEdf] = useState<EdfFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [width, setWidth] = useState(0);
  const [windowStart, setWindowStart] = useState(0);
  const [windowDuration, setWindowDuration] = useState<number>(5);
  const [visibleCount, setVisibleCount] = useState(MAX_CHANNELS);

  const channels = useMemo(() => {
    if (!edf) return [];
    return edf.header.signals
      .filter((signal) => !signal.isAnnotation)
      .slice(0, MAX_CHANNELS);
  }, [edf]);

  const visibleChannels = channels.slice(
    0,
    Math.min(visibleCount, channels.length),
  );
  const duration = edf?.header.durationSeconds ?? 0;
  const maxStart = Math.max(0, duration - windowDuration);

  useEffect(() => {
    const controller = new AbortController();

    fetch(src, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            `No se pudo descargar el archivo EDF (HTTP ${response.status}).`,
          );
        }
        return response.arrayBuffer();
      })
      .then((buffer) => {
        const parsed = parseEdf(buffer);
        const signalChannels = parsed.header.signals.filter(
          (signal) => !signal.isAnnotation,
        );
        if (signalChannels.length === 0) {
          throw new Error("El archivo no contiene canales de señal.");
        }
        setWindowStart(0);
        setEdf(parsed);
      })
      .catch((loadError: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof EdfParseError
            ? loadError.message
            : loadError instanceof Error
              ? loadError.message
              : "No se pudo cargar la señal.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [src, reloadToken]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const applyVisibleCount = () => {
      setVisibleCount(media.matches ? 2 : MAX_CHANNELS);
    };

    applyVisibleCount();
    media.addEventListener("change", applyVisibleCount);
    return () => media.removeEventListener("change", applyVisibleCount);
  }, []);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setWidth(entry.contentRect.width);
    });

    setWidth(element.clientWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, [edf, error, loading]);

  useEffect(() => {
    if (!edf || !canvasRef.current) return;

    const frame = requestAnimationFrame(() => {
      if (!canvasRef.current) return;
      drawViewer(
        canvasRef.current,
        edf,
        channels,
        visibleCount,
        width,
        windowStart,
        windowDuration,
      );
    });

    return () => cancelAnimationFrame(frame);
  }, [channels, edf, visibleCount, width, windowDuration, windowStart]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setEdf(null);
    setWindowStart(0);
    setReloadToken((token) => token + 1);
  }

  function handleWindowDurationChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextDuration = Number(event.target.value);
    const nextMaxStart = Math.max(0, duration - nextDuration);
    setWindowDuration(nextDuration);
    setWindowStart((current) => Math.min(current, nextMaxStart));
  }

  function handleWindowStartChange(event: ChangeEvent<HTMLInputElement>) {
    setWindowStart(Number(event.target.value));
  }

  const canvasLabel = `${title}. ${visibleChannels.length} de ${channels.length} canales visibles. Ventana de ${formatSeconds(windowStart)} a ${formatSeconds(
    Math.min(duration, windowStart + windowDuration),
  )}.`;

  return (
    <div className="mt-6">
      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-line bg-surface p-6 text-sm text-muted"
        >
          Cargando señal EDF…
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900"
        >
          <p className="font-semibold">No se pudo mostrar la señal.</p>
          <p className="mt-1 leading-6">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 rounded-md border border-amber-300 bg-surface px-4 py-2 font-semibold text-amber-900 transition hover:bg-amber-100"
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {!loading && !error && edf ? (
        <>
          <div className="flex flex-wrap items-end gap-4 rounded-lg border border-line bg-surface p-4">
            <div>
              <label htmlFor="viewer-window" className="block text-sm font-semibold">
                Ventana
              </label>
              <select
                id="viewer-window"
                value={windowDuration}
                onChange={handleWindowDurationChange}
                className="mt-2 rounded-md border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
              >
                {WINDOW_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option} s
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setWindowStart((current) =>
                    Math.max(0, current - windowDuration),
                  )
                }
                disabled={windowStart <= 0}
                className="rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
              >
                Ventana anterior
              </button>
              <button
                type="button"
                onClick={() =>
                  setWindowStart((current) =>
                    Math.min(maxStart, current + windowDuration),
                  )
                }
                disabled={windowStart >= maxStart}
                className="rounded-md border border-line px-4 py-2 text-sm font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
              >
                Ventana siguiente
              </button>
            </div>

            <div className="min-w-48 flex-1">
              <label
                htmlFor="viewer-start"
                className="block text-sm font-semibold"
                aria-live="polite"
              >
                Inicio: {formatSeconds(windowStart)} · Fin:{" "}
                {formatSeconds(Math.min(duration, windowStart + windowDuration))}
              </label>
              <input
                id="viewer-start"
                type="range"
                min={0}
                max={maxStart}
                step={0.1}
                value={Math.min(windowStart, maxStart)}
                onChange={handleWindowStartChange}
                className="mt-3 w-full accent-brand"
              />
            </div>
          </div>

          <p className="mt-3 text-sm text-muted">
            Mostrando {visibleChannels.length} de {channels.length} canales.
            {visibleChannels.length < channels.length
              ? " El selector de canales se implementará en la issue #8."
              : ""}
          </p>

          <div
            ref={containerRef}
            className="mt-3 overflow-hidden rounded-lg border border-line bg-surface"
          >
            <canvas
              ref={canvasRef}
              role="img"
              aria-label={canvasLabel}
              className="block w-full"
            >
              {canvasLabel}
            </canvas>
          </div>
        </>
      ) : null}
    </div>
  );
}
