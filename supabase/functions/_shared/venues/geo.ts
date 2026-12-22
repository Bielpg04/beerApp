// Geohash cells and coverage for the on-demand venue sync (US-701).
// Plain TypeScript: used by the venues-sync Edge Function (Deno) and tested with node --test.

export type Bounds = { west: number; south: number; east: number; north: number };

const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

/** Cells of precision 5 are about 4.9 km × 4.9 km. */
export const PRECISION = 5;
/** At most this many cells per sync call (keeps Overpass load and latency bounded). */
export const MAX_CELLS = 12;

export function encodeGeohash(lat: number, lng: number, precision = PRECISION): string {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let hash = '';
  let bit = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch = (ch << 1) | 1;
        lngMin = mid;
      } else {
        ch <<= 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch = (ch << 1) | 1;
        latMin = mid;
      } else {
        ch <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    if (++bit === 5) {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
}

export function cellBounds(hash: string): Bounds {
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let even = true;
  for (const c of hash) {
    const value = BASE32.indexOf(c);
    for (let i = 4; i >= 0; i--) {
      const bitOn = (value >> i) & 1;
      if (even) {
        const mid = (lngMin + lngMax) / 2;
        if (bitOn) lngMin = mid;
        else lngMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (bitOn) latMin = mid;
        else latMax = mid;
      }
      even = !even;
    }
  }
  return { west: lngMin, south: latMin, east: lngMax, north: latMax };
}

/** The precision-5 cells that cover an area, or [] if that would take more than MAX_CELLS. */
export function cellsForBounds(b: Bounds): string[] {
  const sample = cellBounds(encodeGeohash(b.south, b.west));
  const height = sample.north - sample.south;
  const width = sample.east - sample.west;
  const rows = Math.ceil((b.north - b.south) / height) + 1;
  const cols = Math.ceil((b.east - b.west) / width) + 1;
  if (rows * cols > MAX_CELLS * 4) return [];
  const cells = new Set<string>();
  for (let lat = b.south; lat <= b.north + height / 2; lat += height) {
    for (let lng = b.west; lng <= b.east + width / 2; lng += width) {
      cells.add(encodeGeohash(Math.min(lat, b.north), Math.min(lng, b.east)));
      if (cells.size > MAX_CELLS) return [];
    }
  }
  return [...cells];
}

// Rough rectangles: Europe (with Iceland, Canaries and Cyprus), the 48 states, Alaska and Hawaii.
const COVERAGE: Bounds[] = [
  { west: -25, south: 34, east: 45, north: 72 },
  { west: -19, south: 27, east: -13, north: 30 },
  { west: 32, south: 34, east: 35, north: 36 },
  { west: -125, south: 24, east: -66, north: 50 },
  { west: -170, south: 51, east: -129, north: 72 },
  { west: -161, south: 18, east: -154, north: 23 },
];

export function inCoverage(lat: number, lng: number): boolean {
  return COVERAGE.some((r) => lat >= r.south && lat <= r.north && lng >= r.west && lng <= r.east);
}

export function cellCenter(hash: string): { lat: number; lng: number } {
  const b = cellBounds(hash);
  return { lat: (b.south + b.north) / 2, lng: (b.west + b.east) / 2 };
}
