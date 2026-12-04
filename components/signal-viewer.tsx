"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type PointerEvent,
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
const MIN_WINDOW_SECONDS = 0.5;
const DEFAULT_WINDOW_SECONDS = 5;
const PX_PER_MM = 4;
const MIN_GAIN = 0.25;
const MAX_GLOBAL_GAIN = 4;
const MAX_CHANNEL_GAIN = 12;

type SignalViewerProps = {
  src: string;
  title: string;
};

type DragState = {
  pointerId: number;
  startX: number;
  startWindow: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatSeconds(value: number): string {
  if (Number.isInteger(value)) return `${value} s`;
  return `${value.toFixed(1)} s`;
}

function formatGain(value: number): string {
  return `x${Number(value.toFixed(2))}`;
}

function getGutter(width: number): number {
  return width < 640 ? 76 : 104;
}

function getPlotWidth(width: number): number {
  return Math.max(1, width - getGutter(width) - 12);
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
  visibleChannels: EdfSignalHeader[],
  width: number,
  windowStart: number,
  windowDuration: number,
  globalGain: number,
  channelGains: Record<number, number>,
): void {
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

  const gutter = getGutter(width);
  const plotWidth = getPlotWidth(width);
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
    const gain = globalGain * (channelGains[channel.index] ?? 1);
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

      const rawNormalized =
        (samples[sample] - channel.physicalMin) /
        (channel.physicalMax - channel.physicalMin);
      const normalized = 0.5 + (rawNormalized - 0.5) * gain;
      const clamped = clamp(normalized, 0, 1);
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
  const dragRef = useRef<DragState | null>(null);
  const [edf, setEdf] = useState<EdfFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [width, setWidth] = useState(0);
  const [windowStart, setWindowStart] = useState(0);
  const [windowDuration, setWindowDuration] = useState(DEFAULT_WINDOW_SECONDS);
  const [globalGain, setGlobalGain] = useState(1);
  const [channelGains, setChannelGains] = useState<Record<number, number>>({});
  const [channelOrder, setChannelOrder] = useState<number[]>([]);
  const [hiddenChannels, setHiddenChannels] = useState<Set<number>>(new Set());
  const [selectedChannelIndex, setSelectedChannelIndex] = useState<number | null>(null);
  const [activeTimePreset, setActiveTimePreset] = useState<string | null>(null);
  const [activeAmplitudePreset, setActiveAmplitudePreset] = useState<string | null>(
    null,
  );

  const channels = useMemo(() => {
    if (!edf) return [];
    return edf.header.signals
      .filter((signal) => !signal.isAnnotation)
      .slice(0, MAX_CHANNELS);
  }, [edf]);

  const channelMap = useMemo(
    () => new Map(channels.map((channel) => [channel.index, channel])),
    [channels],
  );

  const visibleChannels = useMemo(
    () =>
      channelOrder
        .filter((index) => !hiddenChannels.has(index))
        .map((index) => channelMap.get(index))
        .filter((channel): channel is EdfSignalHeader => Boolean(channel)),
    [channelMap, channelOrder, hiddenChannels],
  );

  const duration = edf?.header.durationSeconds ?? 0;
  const minDuration =
    duration > 0 ? Math.min(MIN_WINDOW_SECONDS, duration) : MIN_WINDOW_SECONDS;
  const maxDuration = Math.max(minDuration, duration);
  const maxStart = Math.max(0, duration - windowDuration);
  const selectedChannel =
    channels.find((channel) => channel.index === selectedChannelIndex) ?? null;
  const selectedChannelGain = selectedChannel
    ? channelGains[selectedChannel.index] ?? 1
    : 1;
  const hasMvChannels = channels.some((channel) =>
    /mv/i.test(channel.physicalDimension),
  );

  const interactionRef = useRef({
    width,
    windowStart,
    windowDuration,
    duration,
    minDuration,
  });

  useEffect(() => {
    interactionRef.current = {
      width,
      windowStart,
      windowDuration,
      duration,
      minDuration,
    };
  }, [duration, minDuration, width, windowDuration, windowStart]);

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
        const signalChannels = parsed.header.signals
          .filter((signal) => !signal.isAnnotation)
          .slice(0, MAX_CHANNELS);

        if (signalChannels.length === 0) {
          throw new Error("El archivo no contiene canales de señal.");
        }

        const order = signalChannels.map((signal) => signal.index);
        const isMobile = window.matchMedia("(max-width: 767px)").matches;

        setChannelOrder(order);
        setHiddenChannels(new Set(isMobile ? order.slice(2) : []));
        setSelectedChannelIndex(order[0] ?? null);
        setGlobalGain(1);
        setChannelGains({});
        setActiveTimePreset(null);
        setActiveAmplitudePreset(null);
        setWindowDuration(
          Math.max(
            MIN_WINDOW_SECONDS,
            Math.min(DEFAULT_WINDOW_SECONDS, parsed.header.durationSeconds),
          ),
        );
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
  }, [reloadToken, src]);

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
  }, [edf, error, loading, visibleChannels.length]);

  useEffect(() => {
    if (!edf || !canvasRef.current || visibleChannels.length === 0) return;

    const frame = requestAnimationFrame(() => {
      if (!canvasRef.current) return;
      drawViewer(
        canvasRef.current,
        edf,
        visibleChannels,
        width,
        windowStart,
        windowDuration,
        globalGain,
        channelGains,
      );
    });

    return () => cancelAnimationFrame(frame);
  }, [
    channelGains,
    edf,
    globalGain,
    visibleChannels,
    width,
    windowDuration,
    windowStart,
  ]);

  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement || !edf) return;

    function handleWheel(event: WheelEvent) {
      const state = interactionRef.current;
      if (state.duration <= 0) return;

      const rect = canvasElement!.getBoundingClientRect();
      const gutter = getGutter(rect.width);
      const plotWidth = getPlotWidth(rect.width);
      const x = event.clientX - rect.left;
      if (x < gutter || x > rect.width - 12) return;

      event.preventDefault();

      const ratio = clamp((x - gutter) / plotWidth, 0, 1);
      const cursorTime = state.windowStart + ratio * state.windowDuration;
      const factor = event.deltaY > 0 ? 1.2 : 0.8;
      const maxDuration = Math.max(state.minDuration, state.duration);
      const nextDuration = clamp(
        state.windowDuration * factor,
        state.minDuration,
        maxDuration,
      );
      const nextMaxStart = Math.max(0, state.duration - nextDuration);
      const nextStart = clamp(
        cursorTime - ratio * nextDuration,
        0,
        nextMaxStart,
      );

      setWindowDuration(nextDuration);
      setWindowStart(nextStart);
      setActiveTimePreset(null);
    }

    canvasElement.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvasElement.removeEventListener("wheel", handleWheel);
  }, [edf, visibleChannels.length]);

  function applyWindow(nextStart: number, nextDuration: number) {
    const safeDuration = clamp(nextDuration, minDuration, maxDuration);
    const safeMaxStart = Math.max(0, duration - safeDuration);
    setWindowDuration(safeDuration);
    setWindowStart(clamp(nextStart, 0, safeMaxStart));
  }

  function handleRetry() {
    setLoading(true);
    setError(null);
    setEdf(null);
    setChannelOrder([]);
    setHiddenChannels(new Set());
    setChannelGains({});
    setSelectedChannelIndex(null);
    setActiveTimePreset(null);
    setActiveAmplitudePreset(null);
    setWindowStart(0);
    setReloadToken((token) => token + 1);
  }

  function handleDurationPreset(seconds: number) {
    applyWindow(0, seconds);
    setActiveTimePreset(null);
  }

  function handleZoomTime(factor: number) {
    const center = windowStart + windowDuration / 2;
    const nextDuration = windowDuration * factor;
    applyWindow(center - nextDuration / 2, nextDuration);
    setActiveTimePreset(null);
  }

  function handleResetTime() {
    applyWindow(0, Math.min(DEFAULT_WINDOW_SECONDS, duration));
    setActiveTimePreset(null);
  }

  function handleApplyTimePreset() {
    const plotWidth = getPlotWidth(width || 680);
    const targetDuration = plotWidth / (25 * PX_PER_MM);
    applyWindow(0, targetDuration);
    setActiveTimePreset("25 mm/s");
  }

  function handleWindowStartChange(event: ChangeEvent<HTMLInputElement>) {
    setWindowStart(clamp(Number(event.target.value), 0, maxStart));
  }

  function handleCanvasKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = windowDuration * 0.1;

    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        applyWindow(windowStart - step, windowDuration);
        break;
      case "ArrowRight":
        event.preventDefault();
        applyWindow(windowStart + step, windowDuration);
        break;
      case "Home":
        event.preventDefault();
        applyWindow(0, windowDuration);
        break;
      case "End":
        event.preventDefault();
        applyWindow(maxStart, windowDuration);
        break;
      case "+":
      case "=":
        event.preventDefault();
        handleZoomTime(0.8);
        break;
      case "-":
      case "_":
        event.preventDefault();
        handleZoomTime(1.25);
        break;
      default:
        break;
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWindow: windowStart,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const plotWidth = getPlotWidth(event.currentTarget.getBoundingClientRect().width);
    const deltaSeconds =
      ((event.clientX - drag.startX) / plotWidth) * windowDuration;

    applyWindow(drag.startWindow - deltaSeconds, windowDuration);
  }

  function handlePointerEnd(event: PointerEvent<HTMLCanvasElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function toggleChannel(index: number) {
    setHiddenChannels((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function showAllChannels() {
    setHiddenChannels(new Set());
  }

  function soloChannel(index: number) {
    setSelectedChannelIndex(index);
    setHiddenChannels(new Set(channelOrder.filter((item) => item !== index)));
  }

  function moveChannel(index: number, direction: -1 | 1) {
    setChannelOrder((current) => {
      const position = current.indexOf(index);
      const target = position + direction;
      if (position < 0 || target < 0 || target >= current.length) return current;

      const next = [...current];
      [next[position], next[target]] = [next[target], next[position]];
      return next;
    });
  }

  function handleChannelSelection(event: ChangeEvent<HTMLSelectElement>) {
    const index = Number(event.target.value);
    if (!Number.isFinite(index)) return;

    setSelectedChannelIndex(index);
    setHiddenChannels((current) => {
      if (!current.has(index)) return current;
      const next = new Set(current);
      next.delete(index);
      return next;
    });
  }

  function handleGlobalGainChange(event: ChangeEvent<HTMLInputElement>) {
    setGlobalGain(Number(event.target.value));
    setActiveAmplitudePreset(null);
  }

  function handleChannelGainChange(event: ChangeEvent<HTMLInputElement>) {
    if (selectedChannelIndex === null) return;
    const value = Number(event.target.value);
    setChannelGains((current) => ({
      ...current,
      [selectedChannelIndex]: value,
    }));
    setActiveAmplitudePreset(null);
  }

  function resetGains() {
    setGlobalGain(1);
    setChannelGains({});
    setActiveAmplitudePreset(null);
  }

  function handleApplyAmplitudePreset() {
    const availableHeight = ROW_HEIGHT - 20;
    const nextGains: Record<number, number> = {};

    for (const channel of channels) {
      if (!/mv/i.test(channel.physicalDimension)) continue;
      const range = channel.physicalMax - channel.physicalMin;
      if (range <= 0) continue;

      const pixelsPerUnit = availableHeight / range;
      nextGains[channel.index] = clamp(
        (10 * PX_PER_MM) / pixelsPerUnit,
        MIN_GAIN,
        MAX_CHANNEL_GAIN,
      );
    }

    setGlobalGain(1);
    setChannelGains(nextGains);
    setActiveAmplitudePreset("10 mm/mV");
  }

  const canvasLabel = `${title}. ${visibleChannels.length} de ${channels.length} canales visibles. Ventana de ${formatSeconds(windowStart)} a ${formatSeconds(
    Math.min(duration, windowStart + windowDuration),
  )}. Ganancia global ${formatGain(globalGain)}.`;

  return (
    <div className="mt-6 [&_button]:min-h-11 [&_select]:min-h-11">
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
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <fieldset className="rounded-lg border border-line bg-surface p-4">
              <legend className="px-1 text-sm font-semibold">Tiempo</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleDurationPreset(5)}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  5 s
                </button>
                <button
                  type="button"
                  onClick={() => handleDurationPreset(10)}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  10 s
                </button>
                <button
                  type="button"
                  onClick={handleApplyTimePreset}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  25 mm/s
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomTime(0.8)}
                  aria-label="Zoom X +, acercar el eje temporal"
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Zoom X +
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomTime(1.25)}
                  aria-label="Zoom X −, alejar el eje temporal"
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Zoom X −
                </button>
                <button
                  type="button"
                  onClick={handleResetTime}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Vista inicial
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyWindow(windowStart - windowDuration, windowDuration)}
                  disabled={windowStart <= 0}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Ventana anterior
                </button>
                <button
                  type="button"
                  onClick={() => applyWindow(windowStart + windowDuration, windowDuration)}
                  disabled={windowStart >= maxStart}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Ventana siguiente
                </button>
              </div>

              <div className="mt-4">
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
                  aria-valuetext={formatSeconds(windowStart)}
                  className="mt-3 w-full accent-brand"
                />
              </div>

              {activeTimePreset ? (
                <p className="mt-3">
                  <span className="rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-dark">
                    {activeTimePreset}
                  </span>
                </p>
              ) : null}
            </fieldset>

            <fieldset className="rounded-lg border border-line bg-surface p-4">
              <legend className="px-1 text-sm font-semibold">Amplitud</legend>

              <div className="mt-3">
                <label
                  htmlFor="viewer-global-gain"
                  className="block text-sm font-semibold"
                >
                  Ganancia global: {formatGain(globalGain)}
                </label>
                <input
                  id="viewer-global-gain"
                  type="range"
                  min={MIN_GAIN}
                  max={MAX_GLOBAL_GAIN}
                  step={0.25}
                  value={globalGain}
                  onChange={handleGlobalGainChange}
                  aria-valuetext={formatGain(globalGain)}
                  className="mt-2 w-full accent-brand"
                />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="viewer-channel"
                    className="block text-sm font-semibold"
                  >
                    Canal
                  </label>
                  <select
                    id="viewer-channel"
                    value={selectedChannelIndex ?? ""}
                    onChange={handleChannelSelection}
                    className="mt-2 w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus:border-brand"
                  >
                    {channels.map((channel) => (
                      <option key={channel.index} value={channel.index}>
                        {channel.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="viewer-channel-gain"
                    className="block text-sm font-semibold"
                  >
                    Ganancia del canal: {formatGain(selectedChannelGain)}
                  </label>
                  <input
                    id="viewer-channel-gain"
                    type="range"
                    min={MIN_GAIN}
                    max={MAX_CHANNEL_GAIN}
                    step={0.25}
                    value={selectedChannelGain}
                    onChange={handleChannelGainChange}
                    disabled={!selectedChannel}
                    aria-valuetext={formatGain(selectedChannelGain)}
                    className="mt-4 w-full accent-brand disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleApplyAmplitudePreset}
                  disabled={!hasMvChannels}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
                >
                  10 mm/mV (ECG)
                </button>
                <button
                  type="button"
                  onClick={resetGains}
                  className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
                >
                  Restablecer ganancias
                </button>
              </div>

              {activeAmplitudePreset ? (
                <p className="mt-3">
                  <span className="rounded bg-brand-soft px-2 py-1 text-xs font-semibold text-brand-dark">
                    {activeAmplitudePreset}
                  </span>
                </p>
              ) : null}
            </fieldset>
          </div>

          <p className="text-sm text-muted" role="status" aria-live="polite">
            Mostrando {visibleChannels.length} de {channels.length} canales.
          </p>

          <details className="rounded-lg border border-line bg-surface p-4">
            <summary className="cursor-pointer text-sm font-semibold">
              Canales visibles: {visibleChannels.length} de {channels.length}{" "}
              (seleccionar)
            </summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={showAllChannels}
                className="rounded-md border border-line px-3 py-2 text-sm font-semibold transition hover:bg-surface-alt"
              >
                Mostrar todos
              </button>
            </div>
            <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
              {channelOrder.map((index, position) => {
                const channel = channelMap.get(index);
                if (!channel) return null;
                const isVisible = !hiddenChannels.has(index);

                return (
                  <li
                    key={index}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-line px-3 py-2"
                  >
                    <label className="flex flex-1 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={isVisible}
                        onChange={() => toggleChannel(index)}
                        className="h-4 w-4 accent-brand"
                      />
                      <span className="font-semibold">{channel.label}</span>
                      <span className="text-xs text-muted">
                        {channel.physicalDimension || "sin unidad"}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => soloChannel(index)}
                      className="rounded border border-line px-2 py-1 text-xs font-semibold transition hover:bg-surface-alt"
                    >
                      Solo
                    </button>
                    <button
                      type="button"
                      onClick={() => moveChannel(index, -1)}
                      disabled={position === 0}
                      aria-label={`Subir ${channel.label}`}
                      className="min-w-11 rounded border border-line px-2 py-1 text-xs font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => moveChannel(index, 1)}
                      disabled={position === channelOrder.length - 1}
                      aria-label={`Bajar ${channel.label}`}
                      className="min-w-11 rounded border border-line px-2 py-1 text-xs font-semibold transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      ↓
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>

          <p className="text-xs leading-5 text-muted">
            Arrastre el gráfico para desplazarse y use la rueda para zoom
            temporal. Con el canvas enfocado, las flechas desplazan y +/− hacen
            zoom.
          </p>

          {visibleChannels.length > 0 ? (
            <div
              ref={containerRef}
              className="overflow-hidden rounded-lg border border-line bg-surface focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2"
            >
              <canvas
                ref={canvasRef}
                role="img"
                tabIndex={0}
                aria-label={canvasLabel}
                aria-describedby="viewer-help"
                aria-keyshortcuts="ArrowLeft ArrowRight Home End + -"
                onKeyDown={handleCanvasKeyDown}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                className="block w-full cursor-grab touch-pan-y focus-visible:outline-none active:cursor-grabbing"
              >
                {canvasLabel}
              </canvas>
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-line p-6 text-sm text-muted">
              Todos los canales están ocultos. Use «Mostrar todos» para volver a
              ver la señal.
            </p>
          )}

          <p id="viewer-help" className="sr-only">
            Visualizador de {title}. Use las flechas izquierda y derecha para
            desplazar la ventana temporal, Home y End para ir al inicio o al
            final, y las teclas más y menos para hacer zoom temporal.
          </p>
        </div>
      ) : null}
    </div>
  );
}
