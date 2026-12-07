/* =========================================================
   The real sky over the first screen's title (Chi, 2026-12-06: 此刻的太陽,
   字是島，潮水是真的, 一句話從世界那端飛來)

   Where the reader is, where the sun and the moon are now, and the tide
   the moon pulls there, worked out from the clock alone: no permission is
   asked for (Chi, 2026-11-23: 不要在主頁詢問). The reader's place is their
   time zone's city, or, for a zone not listed, the longitude its offset
   gives, at 30°N.

   Low-precision formulas (the Astronomical Almanac's for the sun, a
   three-term series for the moon): good to a fraction of a degree, far
   finer than a title can show.

   - The screen is a strip of the Earth through the reader's place, west
     on the left and east on the right, `STRIP_DEG` wide: the sun lights
     the part of it where it is up (`stripLight`), so the line between day
     and night crosses the title around sunrise and sunset, and the whole
     of it is night late in the evening.
   - The tide is the equilibrium tide: high when the moon is overhead or
     underfoot, its range largest at new and full moon (spring tides) and
     least at the quarters (neap tides). A real harbour's tide comes some
     hours after; this is the moon's own.
   ========================================================= */

const RAD = Math.PI / 180;
/**
 * How many degrees of longitude the screen's width stands for: the
 * dawn or the dusk crosses it in under three hours either side of
 * sunrise and sunset, so the title is whole in daylight for most of the
 * day.
 */
export const STRIP_DEG = 80;

export type Place = { lat: number; lon: number };

/** The cities of the app's languages, and a few more time zones' own. */
const ZONES: Record<string, Place> = {
  "Asia/Taipei": { lat: 25.03, lon: 121.56 },
  "Asia/Tokyo": { lat: 35.68, lon: 139.69 },
  "Asia/Seoul": { lat: 37.57, lon: 126.98 },
  "Asia/Hong_Kong": { lat: 22.32, lon: 114.17 },
  "Asia/Macau": { lat: 22.2, lon: 113.54 },
  "Asia/Shanghai": { lat: 31.23, lon: 121.47 },
  "Asia/Singapore": { lat: 1.35, lon: 103.82 },
  "Asia/Kuala_Lumpur": { lat: 3.14, lon: 101.69 },
  "Asia/Bangkok": { lat: 13.76, lon: 100.5 },
  "Europe/Madrid": { lat: 40.42, lon: -3.7 },
  "Europe/Paris": { lat: 48.86, lon: 2.35 },
  "Europe/Rome": { lat: 41.9, lon: 12.5 },
  "Europe/London": { lat: 51.51, lon: -0.13 },
  "Europe/Berlin": { lat: 52.52, lon: 13.4 },
  "Europe/Amsterdam": { lat: 52.37, lon: 4.9 },
  "America/New_York": { lat: 40.71, lon: -74.01 },
  "America/Chicago": { lat: 41.88, lon: -87.63 },
  "America/Denver": { lat: 39.74, lon: -104.99 },
  "America/Los_Angeles": { lat: 34.05, lon: -118.24 },
  "America/Vancouver": { lat: 49.28, lon: -123.12 },
  "America/Toronto": { lat: 43.65, lon: -79.38 },
  "America/Mexico_City": { lat: 19.43, lon: -99.13 },
  "America/Sao_Paulo": { lat: -23.55, lon: -46.63 },
  "America/Buenos_Aires": { lat: -34.6, lon: -58.38 },
  "Australia/Sydney": { lat: -33.87, lon: 151.21 },
  "Australia/Melbourne": { lat: -37.81, lon: 144.96 },
  "Pacific/Auckland": { lat: -36.85, lon: 174.76 },
};

/**
 * The places each of the title's words is spoken (TITLE_WORDS' `lang`):
 * where a word comes from when it flies into the title, and its light's
 * colour (Chi, 2026-12-06: 增加一個細節小顏色).
 */
export const LANGUAGE_PLACES: Record<string, { city: string; place: Place; colour: string }> = {
  "zh-Hant": { city: "Taipei", place: ZONES["Asia/Taipei"], colour: "#7fd6ff" },
  en: { city: "London", place: ZONES["Europe/London"], colour: "#b59cff" },
  es: { city: "Madrid", place: ZONES["Europe/Madrid"], colour: "#f5b335" },
  fr: { city: "Paris", place: ZONES["Europe/Paris"], colour: "#7d95ff" },
  it: { city: "Rome", place: ZONES["Europe/Rome"], colour: "#e9774f" },
  ja: { city: "Tokyo", place: ZONES["Asia/Tokyo"], colour: "#ff5f57" },
  ko: { city: "Seoul", place: ZONES["Asia/Seoul"], colour: "#6fd3b8" },
};

/** The cities whose lights are brightest in the title at night. */
export const CITY_LIGHTS: ReadonlyArray<Place> = Object.values(LANGUAGE_PLACES).map((entry) => entry.place);

/** The reader's place, from their time zone (or its offset, minutes east of UTC). */
export function readerPlace(timeZone: string | undefined, offsetEast: number): Place {
  const known = timeZone ? ZONES[timeZone] : undefined;
  if (known) return known;
  return { lat: 30, lon: Math.max(-180, Math.min(180, offsetEast / 4)) };
}

/** The reader's place, from this browser's clock. */
export function readerPlaceNow(): Place {
  let zone: string | undefined;
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    zone = undefined;
  }
  return readerPlace(zone, -new Date().getTimezoneOffset());
}

const norm360 = (deg: number) => ((deg % 360) + 360) % 360;
const norm180 = (deg: number) => norm360(deg + 180) - 180;

/** Days from 2000-01-01 12:00 UTC (J2000). */
export function daysSinceJ2000(date: Date): number {
  return date.getTime() / 86_400_000 - 10_957.5;
}

/** Greenwich mean sidereal time, degrees. */
function siderealDeg(d: number): number {
  return norm360(280.46061837 + 360.98564736629 * d);
}

/** Where the sun is in the sky's own coordinates: right ascension, declination and ecliptic longitude, degrees. */
export function sunSky(date: Date) {
  const d = daysSinceJ2000(date);
  const mean = 280.46 + 0.9856474 * d;
  const g = (357.528 + 0.9856003 * d) * RAD;
  const lambda = (mean + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = (23.439 - 0.0000004 * d) * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda)) / RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda)) / RAD;
  return { ra: norm360(ra), dec, lon: norm360(lambda / RAD) };
}

/** Where the moon is: right ascension, declination and ecliptic longitude, degrees. */
export function moonSky(date: Date) {
  const d = daysSinceJ2000(date);
  const mean = 218.316 + 13.176396 * d;
  const anomaly = (134.963 + 13.064993 * d) * RAD;
  const node = (93.272 + 13.22935 * d) * RAD;
  const lambda = (mean + 6.289 * Math.sin(anomaly)) * RAD;
  const beta = 5.128 * Math.sin(node) * RAD;
  const tilt = 23.439 * RAD;
  const ra = Math.atan2(Math.sin(lambda) * Math.cos(tilt) - Math.tan(beta) * Math.sin(tilt), Math.cos(lambda)) / RAD;
  const dec = Math.asin(Math.sin(beta) * Math.cos(tilt) + Math.cos(beta) * Math.sin(tilt) * Math.sin(lambda)) / RAD;
  return { ra: norm360(ra), dec, lon: norm360(lambda / RAD) };
}

/** How far west of the meridian at `lon` a body at right ascension `ra` is, degrees (−180..180). */
function hourAngle(ra: number, date: Date, lon: number): number {
  return norm180(siderealDeg(daysSinceJ2000(date)) + lon - ra);
}

/**
 * A body's altitude over the horizon and its azimuth (from north, toward
 * east), degrees, seen from `place`.
 */
function skyAt(sky: { ra: number; dec: number }, date: Date, place: Place) {
  const h = hourAngle(sky.ra, date, place.lon) * RAD;
  const lat = place.lat * RAD;
  const dec = sky.dec * RAD;
  const altitude = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h)) / RAD;
  const azimuth = norm360(
    Math.atan2(-Math.cos(dec) * Math.sin(h), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.cos(h) * Math.sin(lat)) / RAD,
  );
  return { altitude, azimuth };
}

export const sunAt = (date: Date, place: Place) => skyAt(sunSky(date), date, place);
export const moonAt = (date: Date, place: Place) => skyAt(moonSky(date), date, place);

/**
 * The sun on the strip of the Earth the screen stands for:
 * light(x) = a + b·cos(h0 + (x − 0.5)·span), x across the screen 0..1,
 * the sine of the sun's altitude there (above 0, day).
 */
export function stripLight(date: Date, place: Place, spanDeg = STRIP_DEG) {
  const sun = sunSky(date);
  const lat = place.lat * RAD;
  const dec = sun.dec * RAD;
  return {
    a: Math.sin(lat) * Math.sin(dec),
    b: Math.cos(lat) * Math.cos(dec),
    h0: hourAngle(sun.ra, date, place.lon) * RAD,
    span: spanDeg * RAD,
  };
}

export type Strip = ReturnType<typeof stripLight>;

/** The sine of the sun's altitude at `x` (0..1 across the screen). */
export function lightOnStrip(strip: Strip, x: number): number {
  return strip.a + strip.b * Math.cos(strip.h0 + (x - 0.5) * strip.span);
}

/** The longitude at `x` (0..1 across the screen) on the strip round `place`. */
export function longitudeOnStrip(place: Place, x: number, spanDeg = STRIP_DEG): number {
  return norm180(place.lon + (x - 0.5) * spanDeg);
}

/**
 * The moon's tide at longitude `lon`: `level` 0 (low) .. 1 (high), and
 * `range`, how far it swings this fortnight, 0.4 at neap .. 1 at spring.
 */
export function tideAt(date: Date, lon: number) {
  const moon = moonSky(date);
  const sun = sunSky(date);
  // Twice a lunar day: high with the moon overhead and underfoot.
  const h = hourAngle(moon.ra, date, lon) * RAD;
  // Spring tides when the sun and the moon pull in line, neap at right angles.
  const apart = (moon.lon - sun.lon) * RAD;
  const range = 0.7 + 0.3 * Math.cos(2 * apart);
  const level = 0.5 + 0.5 * Math.cos(2 * h) * range;
  return { level, range };
}
