/* =========================================================
   The title's word, flown in from where it is spoken (Chi, 2026-12-06:
   一句話從世界那端飛來)

   When the title's word for "phrase" turns into another language's
   (heroLife.ts), the school's Earth first turns to the place that word
   is spoken (FishSchool.tsx), a light shows there, and a little school
   of fish of light swims from it along an arc into the word; there it
   rings out and the word is cut into its materials (heroMaterial.ts).
   When the reader's own word comes back, the visitor swims home.
   New: a word two languages share (frase: Madrid and Rome; phrase:
   London and Paris) sets out from both cities at once, and the two
   schools meet in the word. Colour: each language's light is its own
   (heroEarth.ts LANGUAGE_PLACES).

   Drawn on its own canvas over the page (over the shell's whole window
   on a computer, since the Earth swims beside the page's column there).
   Every mark is worked out from when its flight began, so it is the same
   at any frame rate.
   ========================================================= */

export type Point = { x: number; y: number };

/** What heroLife.ts asks when the title's word turns (`landing-word-flight`; FishSchool.tsx flies it). */
export type WordFlightRequest = {
  /** The languages the word is spoken in (TITLE_WORDS' `lang`). */
  langs: string[];
  /** The reader's own word coming back: the visitor swims home. */
  home: boolean;
  /** Set by whoever will fly it; unset, the word turns at once. */
  claimed?: boolean;
  /** When the fish reach the word. */
  onLand?: () => void;
};

/** An arc from `from` to `to`, lifted `lift` px over the higher end. */
export type Arc = { from: Point; to: Point; lift: number };

/** How long a flight takes, ms, and how long its ring lasts after. */
export const FLIGHT_MS = 1200;
const RING_MS = 900;
/** How many fish swim in a flight, and how far apart along the arc. */
const FISH = 11;
const GAP = 0.034;

/** Where on `arc` the flight is at `u` (0..1): a quadratic curve. */
export function arcPoint(arc: Arc, u: number): Point {
  const top = Math.min(arc.from.y, arc.to.y) - arc.lift;
  const c = { x: (arc.from.x + arc.to.x) / 2, y: top };
  const v = 1 - u;
  return { x: v * v * arc.from.x + 2 * v * u * c.x + u * u * arc.to.x, y: v * v * arc.from.y + 2 * v * u * c.y + u * u * arc.to.y };
}

/** Eases out of the place and into the word. */
export const flightEase = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

type Flight = { arcs: Arc[]; colour: string; start: number; ms: number; landed: boolean; onLand?: () => void; home: boolean };
type Pin = { at: Point; colour: string; start: number; until: number };

export type WordFlight = {
  /** Fish swim along `arcs` from `now`, in `colour`; `onLand` when they reach the word. */
  launch(now: number, arcs: Arc[], colour: string, onLand?: () => void, home?: boolean): void;
  /** A light showing at `at` (a place on the Earth, called `key`) until `until`; moved there if it is showing. */
  pin(now: number, key: string, at: Point, colour: string, until: number): void;
  /** Draws at `now` (ms); whether anything is left to draw. */
  frame(now: number): boolean;
  resize(width: number, height: number, ratio: number): void;
  clear(): void;
};

function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function createWordFlight(canvas: HTMLCanvasElement): WordFlight | null {
  const g = canvas.getContext("2d");
  if (!g) return null;
  let ratio = 1;
  let flights: Flight[] = [];
  const pins = new Map<string, Pin>();
  let drawn = false;

  const fish = (at: Point, heading: number, length: number, colour: string, alpha: number, core: boolean) => {
    g.save();
    g.translate(at.x, at.y);
    g.rotate(heading);
    g.fillStyle = rgba(colour, alpha);
    g.beginPath();
    g.ellipse(0, 0, length, length * 0.32, 0, 0, Math.PI * 2);
    g.fill();
    // The tail, a little fork behind.
    g.beginPath();
    g.moveTo(-length * 0.8, 0);
    g.lineTo(-length * 1.5, length * 0.45);
    g.lineTo(-length * 1.5, -length * 0.45);
    g.closePath();
    g.fill();
    if (core) {
      g.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`;
      g.beginPath();
      g.ellipse(length * 0.15, 0, length * 0.45, length * 0.16, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  };

  return {
    launch(now, arcs, colour, onLand, home = false) {
      flights.push({ arcs, colour, start: now, ms: FLIGHT_MS, landed: false, onLand, home });
    },
    pin(now, key, at, colour, until) {
      const showing = pins.get(key);
      if (showing && now < showing.until + 400) Object.assign(showing, { at, colour, until });
      else pins.set(key, { at, colour, start: now, until });
    },
    frame(now) {
      if (!flights.length && !pins.size) {
        if (drawn) {
          g.setTransform(1, 0, 0, 1, 0, 0);
          g.clearRect(0, 0, canvas.width, canvas.height);
          drawn = false;
        }
        return false;
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawn = true;

      for (const [key, pin] of pins) if (now >= pin.until + 400) pins.delete(key);
      for (const pin of pins.values()) {
        const age = (now - pin.start) / 1000;
        const fade = Math.min(1, age * 3) * Math.max(0, Math.min(1, (pin.until + 400 - now) / 400));
        const pulse = 0.5 + 0.5 * Math.sin(age * 9);
        g.fillStyle = rgba(pin.colour, 0.25 * fade);
        g.beginPath();
        g.arc(pin.at.x, pin.at.y, 7 + pulse * 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = rgba(pin.colour, 0.95 * fade);
        g.beginPath();
        g.arc(pin.at.x, pin.at.y, 2.6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgba(255, 255, 255, ${(0.9 * fade).toFixed(3)})`;
        g.beginPath();
        g.arc(pin.at.x, pin.at.y, 1.1, 0, Math.PI * 2);
        g.fill();
      }

      flights = flights.filter((f) => now - f.start < f.ms + RING_MS);
      for (const f of flights) {
        const t = Math.min(1, (now - f.start) / f.ms);
        const u = flightEase(t);
        for (const arc of f.arcs) {
          // A school strung out behind its leader, each fish weaving a little.
          for (let k = FISH - 1; k >= 0; k -= 1) {
            const v = u - k * GAP * (1 - 0.6 * t * t);
            if (v <= 0 || t >= 1) continue;
            const p = arcPoint(arc, Math.min(1, v));
            const q = arcPoint(arc, Math.min(1, v + 0.01));
            const heading = Math.atan2(q.y - p.y, q.x - p.x);
            const weave = Math.sin(now / 90 + k * 1.3) * (1.2 + k * 0.25);
            const at = { x: p.x - Math.sin(heading) * weave, y: p.y + Math.cos(heading) * weave };
            const alpha = (1 - k / FISH) * (f.home ? 0.7 : 0.95);
            fish(at, heading, Math.max(2.2, 5.2 - k * 0.3), f.colour, alpha, k === 0);
          }
          // A thread of light behind the leader.
          if (t < 1) {
            g.strokeStyle = rgba(f.colour, 0.35);
            g.lineWidth = 1;
            g.beginPath();
            const tail = Math.max(0, u - 0.22);
            for (let v = tail; v <= u; v += 0.02) {
              const p = arcPoint(arc, v);
              if (v === tail) g.moveTo(p.x, p.y);
              else g.lineTo(p.x, p.y);
            }
            g.stroke();
          }
        }
        if (t >= 1 && !f.landed) {
          f.landed = true;
          f.onLand?.();
        }
        // In the word, a ring in the word's colour.
        if (t >= 1 && !f.home) {
          const age = (now - f.start - f.ms) / RING_MS;
          const end = f.arcs[0].to;
          const r = 6 + age * 46;
          g.strokeStyle = rgba(f.colour, 0.75 * (1 - age));
          g.lineWidth = 1.4;
          g.beginPath();
          g.ellipse(end.x, end.y, r, r * 0.42, 0, 0, Math.PI * 2);
          g.stroke();
        }
      }
      return true;
    },
    resize(width, height, r) {
      ratio = r;
      canvas.width = Math.max(1, Math.round(width * r));
      canvas.height = Math.max(1, Math.round(height * r));
    },
    clear() {
      flights = [];
      pins.clear();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      drawn = false;
    },
  };
}
