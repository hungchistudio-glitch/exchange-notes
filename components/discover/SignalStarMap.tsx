"use client";

import { useEffect, useMemo, useRef } from "react";

import BottomSheet from "@/components/foundation/overlays/BottomSheet";
import useCosmicMode from "@/hooks/useCosmicMode";
import { fill } from "@/lib/i18n/format";
import type { TranslationDictionary } from "@/lib/i18n/types";
import type { LanguageCode } from "@/lib/languages";
import { greatCircle, project, receiverPlace, signalsOf, type Signal } from "@/lib/discover/signalSources";
import { PLATES, coasts, densify, landDots, subsolar } from "@/lib/discover/worldOutline";
import type { DailyNewsCard } from "@/lib/types/dailyNews";

import styles from "./SignalStarMap.module.css";

const TILT = 18;
const RAD = Math.PI / 180;

type Place = { lat: number; lon: number };

/*
 * The world, made once on the first open: the land as a field of dots, the
 * coasts, and the plate boundaries bent to the globe. Each dot keeps where
 * it points, for the day and the night, and whether a town's lights would
 * show there after dark (a fixed one in six or so, so they never flicker).
 */
let world: {
  dots: Array<{ lat: number; lon: number; v: [number, number, number]; lit: boolean }>;
  coasts: Place[][];
  plates: Place[][];
} | null = null;

function worldOnce() {
  if (world) return world;
  const toPlaces = (line: ReadonlyArray<readonly [number, number]>) => densify(line, 2).map(([lon, lat]) => ({ lat, lon }));
  world = {
    dots: landDots(2.6).map(([lon, lat]) => {
      const hash = Math.sin(lon * 12.9898 + lat * 78.233) * 43758.5453;
      return { lat, lon, v: unit(lat, lon), lit: hash - Math.floor(hash) < 0.17 };
    }),
    coasts: coasts().map(toPlaces),
    plates: PLATES.map(toPlaces),
  };
  return world;
}

function unit(lat: number, lon: number): [number, number, number] {
  return [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
}

/** The line where day meets night: the great circle a quarter turn from the sun. */
function terminatorOf(sun: Place): Place[] {
  const s = unit(sun.lat, sun.lon);
  // Two directions at right angles to the sun, and to each other.
  const helper: [number, number, number] = Math.abs(s[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const a = normalise(cross(s, helper));
  const b = cross(s, a);
  return Array.from({ length: 121 }, (_, i) => {
    const t = (i / 120) * Math.PI * 2;
    const x = a[0] * Math.cos(t) + b[0] * Math.sin(t);
    const y = a[1] * Math.cos(t) + b[1] * Math.sin(t);
    const z = a[2] * Math.cos(t) + b[2] * Math.sin(t);
    return { lat: Math.asin(Math.max(-1, Math.min(1, z))) / RAD, lon: Math.atan2(y, x) / RAD };
  });
}
function cross(a: readonly number[], b: readonly number[]): [number, number, number] {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function normalise(v: [number, number, number]): [number, number, number] {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

/**
 * Today's signal map (Chi, 2026-11-28: 訊號來源星圖): a holographic globe
 * turning slowly, a light at every city today's stories came from and a
 * packet running along the great circle from it to the reader; below it,
 * the stories by city, each a way into the story.
 *
 * The globe has a world on it (Chi, the same day: 地球儀上應該要有各板塊的
 * 線條，做更多的細節): the land as dots with its coasts traced, the
 * boundaries of the tectonic plates dashed, today's night side dimmed with
 * towns' lights in it and the line where day meets night, a thin
 * atmosphere round the rim, and a scan line crossing it now and then.
 */
export default function SignalStarMap({
  open,
  onClose,
  cards,
  language,
  copy,
  onOpenStory,
}: {
  open: boolean;
  onClose: () => void;
  cards: readonly DailyNewsCard[];
  language: LanguageCode;
  copy: TranslationDictionary["discover"]["starMap"];
  onOpenStory: (id: string) => void;
}) {
  const cosmic = useCosmicMode();
  const signals = useMemo(() => signalsOf(cards), [cards]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const view = useRef({ lon: 100, lat: TILT, dragging: false, lastX: 0, lastY: 0, idleSince: 0 });

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const receiver = receiverPlace();
    const arcs = signals.map((signal) => greatCircle(signal, receiver, 40));
    const ink = cosmic
      ? {
          rim: "rgba(184,232,229,0.75)", grid: "rgba(184,232,229,0.09)", glow: "rgba(126,214,255,", body: ["#16222c", "#0b1218"], label: "#e4ecee", home: "#ffd479",
          land: "184,232,229", night: "110,140,152", town: "255,206,120", coast: "rgba(184,232,229,0.42)", plate: "rgba(255,138,101,0.62)", dusk: "rgba(126,214,255,0.32)", air: "126,214,255", scan: "126,214,255", shade: "rgba(0,4,8,0.38)",
        }
      : {
          rim: "rgba(47,111,98,0.6)", grid: "rgba(47,111,98,0.08)", glow: "rgba(47,143,127,", body: ["#fbf8f1", "#e9e1d2"], label: "#1d1a15", home: "#b07826",
          land: "47,111,98", night: "60,78,84", town: "196,128,36", coast: "rgba(47,111,98,0.45)", plate: "rgba(186,84,52,0.6)", dusk: "rgba(29,26,21,0.22)", air: "47,143,127", scan: "47,143,127", shade: "rgba(40,34,26,0.11)",
        };
    const earth = worldOnce();
    // The sun moves a degree in four minutes: where it is when the map opens is enough.
    const sun = subsolar();
    const sunV = unit(sun.lat, sun.lon);
    const daylight = earth.dots.map(({ v }) => v[0] * sunV[0] + v[1] * sunV[1] + v[2] * sunV[2]);
    const dusk = terminatorOf(sun);
    let frame = 0;
    let last = 0;
    // The reader in the middle, a little below it: the signals come to them.
    view.current.lon = receiver.lon - 25;
    view.current.lat = Math.max(-40, Math.min(55, receiver.lat + 8));

    const draw = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const state = view.current;
      if (!state.dragging && !reduced && now - state.idleSince > 900) state.lon -= dt * 9;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const size = canvas.clientWidth;
      if (canvas.width !== Math.round(size * ratio)) {
        canvas.width = Math.round(size * ratio);
        canvas.height = Math.round(size * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, size, size);
      const r = size * 0.42;
      const cx = size / 2;
      const cy = size / 2;
      const at = (lat: number, lon: number) => {
        const point = project(lat, lon, state.lat, state.lon);
        return { x: cx + point.x * r, y: cy + point.y * r, front: point.front, depth: point.depth };
      };

      // A thin atmosphere, just past the rim.
      const air = context.createRadialGradient(cx, cy, r * 0.94, cx, cy, r * 1.13);
      air.addColorStop(0, `rgba(${ink.air},0.28)`);
      air.addColorStop(1, `rgba(${ink.air},0)`);
      context.fillStyle = air;
      context.beginPath();
      context.arc(cx, cy, r * 1.13, 0, Math.PI * 2);
      context.fill();

      // The body: glass, lit from the upper left.
      const body = context.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      body.addColorStop(0, ink.body[0]);
      body.addColorStop(1, ink.body[1]);
      context.fillStyle = body;
      context.beginPath();
      context.arc(cx, cy, r, 0, Math.PI * 2);
      context.fill();

      /* The night side in shadow: the front half of the line where day
         meets night, closed along the rim on the side away from the sun. */
      const sunNow = at(sun.lat, sun.lon);
      const sx = (sunNow.x - cx) / r;
      const sy = (sunNow.y - cy) / r;
      if (Math.hypot(sx, sy) < 0.02) {
        if (!sunNow.front) {
          context.fillStyle = ink.shade;
          context.beginPath();
          context.arc(cx, cy, r, 0, Math.PI * 2);
          context.fill();
        }
      } else {
        const points = dusk.slice(0, -1).map((place) => at(place.lat, place.lon));
        const n = points.length;
        const start = points.findIndex((point, i) => point.front && !points[(i + n - 1) % n].front);
        if (start >= 0) {
          const run = [];
          for (let k = 0; k < n && points[(start + k) % n].front; k += 1) run.push(points[(start + k) % n]);
          const first = run[0];
          const last = run[run.length - 1];
          const from = Math.atan2(last.y - cy, last.x - cx);
          const to = Math.atan2(first.y - cy, first.x - cx);
          const away = Math.atan2(-sy, -sx);
          const turn = (angle: number) => ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          // Clockwise from the run's end back to its start, unless that misses the night.
          const clockwise = turn(away - from) < turn(to - from);
          context.fillStyle = ink.shade;
          context.beginPath();
          context.moveTo(first.x, first.y);
          for (const point of run) context.lineTo(point.x, point.y);
          context.arc(cx, cy, r, from, to, !clockwise);
          context.closePath();
          context.fill();
        }
      }

      // Meridians and parallels, front half only, faint under the land.
      context.strokeStyle = ink.grid;
      context.lineWidth = 0.7;
      const line = (points: Place[]) => {
        context.beginPath();
        let pen = false;
        for (const point of points) {
          const p = at(point.lat, point.lon);
          if (!p.front) { pen = false; continue; }
          if (pen) context.lineTo(p.x, p.y);
          else context.moveTo(p.x, p.y);
          pen = true;
        }
        context.stroke();
      };
      for (let lon = -180; lon < 180; lon += 30) line(Array.from({ length: 37 }, (_, i) => ({ lat: -90 + i * 5, lon })));
      for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 73 }, (_, i) => ({ lat, lon: -180 + i * 5 })));

      /* The land, a dot every 2.6 degrees: brighter facing us, dim on the
         night side, with towns lit there. Sorted into a few paths by kind
         and depth, so 1,700 dots are a dozen fills rather than 1,700. */
      const buckets = new Map<string, Path2D>();
      const dotAt = (key: string, x: number, y: number, size: number) => {
        let path = buckets.get(key);
        if (!path) { path = new Path2D(); buckets.set(key, path); }
        path.rect(x - size / 2, y - size / 2, size, size);
      };
      earth.dots.forEach((dot, index) => {
        const p = at(dot.lat, dot.lon);
        if (!p.front) return;
        const band = p.depth > 0.66 ? 2 : p.depth > 0.33 ? 1 : 0;
        const size = 1.1 + band * 0.35;
        const day = daylight[index];
        if (day < -0.04 && dot.lit) dotAt(`town:${band}`, p.x, p.y, size + 0.5);
        else dotAt(`${day < -0.04 ? "night" : "land"}:${band}`, p.x, p.y, size);
      });
      const alpha = [0.34, 0.6, 0.85];
      for (const [key, path] of buckets) {
        const [kind, band] = key.split(":");
        const shade = kind === "land" ? ink.land : kind === "night" ? ink.night : ink.town;
        const a = alpha[Number(band)] * (kind === "night" ? 0.55 : 1);
        context.fillStyle = `rgba(${shade},${a.toFixed(2)})`;
        context.fill(path);
      }

      // The coasts, traced over the dots.
      context.strokeStyle = ink.coast;
      context.lineWidth = 0.75;
      earth.coasts.forEach(line);

      // The plates' edges: the ridges, the trenches, the ring of fire.
      context.save();
      context.strokeStyle = ink.plate;
      context.lineWidth = 0.95;
      context.setLineDash([3.5, 2.5]);
      earth.plates.forEach(line);
      context.restore();

      // Where day meets night.
      context.strokeStyle = ink.dusk;
      context.lineWidth = 1;
      line(dusk);

      // Now and then a scan line crosses the glass, left to right.
      if (!reduced) {
        const sweep = ((now / 1000) % 7) / 7;
        if (sweep < 0.45) {
          const x = cx - r + (sweep / 0.45) * r * 2;
          context.save();
          context.beginPath();
          context.arc(cx, cy, r, 0, Math.PI * 2);
          context.clip();
          const band = context.createLinearGradient(x - 26, 0, x + 4, 0);
          band.addColorStop(0, `rgba(${ink.scan},0)`);
          band.addColorStop(0.85, `rgba(${ink.scan},0.16)`);
          band.addColorStop(1, `rgba(${ink.scan},0.5)`);
          context.fillStyle = band;
          context.fillRect(x - 26, cy - r, 30, r * 2);
          context.restore();
        }
      }

      // The rim, last, so the land never spills over it.
      context.strokeStyle = ink.rim;
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(cx, cy, r, 0, Math.PI * 2);
      context.stroke();

      // The arcs, lifted a little off the surface, with a packet running home.
      arcs.forEach((arc, index) => {
        context.strokeStyle = `${ink.glow}0.45)`;
        context.lineWidth = 1.1;
        line(arc);
        if (reduced) return;
        const travel = ((now / 1000) * 0.32 + index * 0.27) % 1;
        const point = arc[Math.floor(travel * (arc.length - 1))];
        const p = at(point.lat, point.lon);
        if (!p.front) return;
        context.fillStyle = `${ink.glow}0.95)`;
        context.beginPath();
        context.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        context.fill();
      });

      // Every city's light, pulsing; its name beside it when it faces us,
      // moved up or down out of another name's way (Seoul, Taipei and Tokyo
      // sit close together), or left out when there is no room: the list
      // below names them all.
      context.font = "600 11px ui-sans-serif, system-ui, sans-serif";
      const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
      const room = (x: number, y: number, w: number) => {
        const box = { x, y: y - 10, w, h: 13 };
        if (placed.some((other) => box.x < other.x + other.w && other.x < box.x + box.w && box.y < other.y + other.h && other.y < box.y + box.h)) return false;
        placed.push(box);
        return true;
      };
      const home = at(receiver.lat, receiver.lon);
      if (home.front) room(home.x + 8, home.y + 14, context.measureText(copy.receiver).width);
      signals.forEach((signal: Signal, index) => {
        const p = at(signal.lat, signal.lon);
        if (!p.front) return;
        const pulse = reduced ? 0.5 : ((now / 1000) * 0.8 + index * 0.31) % 1;
        context.strokeStyle = `${ink.glow}${(0.7 * (1 - pulse)).toFixed(2)})`;
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(p.x, p.y, 4 + pulse * 12, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = `${ink.glow}1)`;
        context.beginPath();
        context.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
        context.fill();
        const label = `${copy.cities[signal.city]} · ${signal.cards.length}`;
        const width = context.measureText(label).width;
        const dy = [-6, 14, -20, 28].find((offset) => room(p.x + 8, p.y + offset, width));
        if (dy === undefined) return;
        context.fillStyle = ink.label;
        context.globalAlpha = Math.min(1, 0.35 + p.depth);
        context.fillText(label, p.x + 8, p.y + dy);
        context.globalAlpha = 1;
      });

      // The reader: where the signals are coming to.
      if (home.front) {
        context.fillStyle = ink.home;
        context.beginPath();
        context.arc(home.x, home.y, 4, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = ink.label;
        context.fillText(copy.receiver, home.x + 8, home.y + 14);
      }

      if (!reduced || state.dragging) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    // Turned by hand: a drag spins it, and it carries on by itself after.
    const down = (event: PointerEvent) => {
      view.current.dragging = true;
      view.current.lastX = event.clientX;
      view.current.lastY = event.clientY;
      canvas.setPointerCapture?.(event.pointerId);
      if (reduced) frame = requestAnimationFrame(draw);
    };
    const move = (event: PointerEvent) => {
      if (!view.current.dragging) return;
      view.current.lon -= (event.clientX - view.current.lastX) * 0.45;
      view.current.lat = Math.max(-60, Math.min(70, view.current.lat + (event.clientY - view.current.lastY) * 0.3));
      view.current.lastX = event.clientX;
      view.current.lastY = event.clientY;
    };
    const up = () => {
      view.current.dragging = false;
      view.current.idleSince = performance.now();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [open, signals, cosmic, copy]);

  return (
    <BottomSheet open={open} onClose={onClose} title={copy.title} description={copy.subtitle}>
      <div className={styles.map}>
        <canvas ref={canvasRef} className={styles.globe} role="img" aria-label={copy.title} />
        <p className={styles.legend}>
          <span><span className={styles.plateKey} aria-hidden="true" />{copy.legendPlates}</span>
          <span><span className={styles.nightKey} aria-hidden="true" />{copy.legendNight}</span>
        </p>
      </div>
      <ul className={styles.list}>
        {signals.map((signal) => (
          <li key={signal.city} className={styles.city}>
            <p className={styles.cityName}>
              <span className={styles.dot} aria-hidden="true" />
              {copy.cities[signal.city]}
              <span className={styles.meta}>
                {signal.sources.join(" · ")} · {signal.cards.length === 1 ? copy.storyOne : fill(copy.stories, { count: String(signal.cards.length) })}
              </span>
            </p>
            {signal.cards.map((card) => (
              <button
                key={card.id}
                type="button"
                className={styles.story}
                onClick={() => {
                  onClose();
                  onOpenStory(card.id);
                }}
              >
                {card.titles[language] ?? Object.values(card.titles)[0]}
              </button>
            ))}
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
