// Overpass query and venue sync for a set of geohash cells (US-701).
import { cellBounds, cellCenter, cellsForBounds, inCoverage, type Bounds } from './geo.ts';

export const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export type VenueKind = 'bar' | 'pub' | 'biergarten' | 'brewery' | 'other';

export type OsmVenue = {
  osmType: 'node' | 'way' | 'relation';
  osmId: number;
  name: string;
  kind: VenueKind;
  lat: number;
  lng: number;
  address: string | null;
  city: string | null;
  country: string | null;
};

type OverpassElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export type OverpassResponse = { elements: OverpassElement[] };

export function overpassQuery(b: Bounds): string {
  const box = `${b.south},${b.west},${b.north},${b.east}`;
  return (
    '[out:json][timeout:25];(' +
    `nwr["amenity"~"^(bar|pub|biergarten)$"](${box});` +
    `nwr["craft"="brewery"](${box});` +
    `nwr["microbrewery"="yes"](${box});` +
    ');out center tags;'
  );
}

function kindOf(tags: Record<string, string>): VenueKind {
  if (tags.amenity === 'bar' || tags.amenity === 'pub' || tags.amenity === 'biergarten') return tags.amenity;
  if (tags.craft === 'brewery' || tags.microbrewery === 'yes') return 'brewery';
  return 'other';
}

export function parseOverpass(response: OverpassResponse): OsmVenue[] {
  const venues: OsmVenue[] = [];
  for (const el of response.elements ?? []) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!name || lat === undefined || lng === undefined) continue;
    const street = [tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' ');
    const country = tags['addr:country']?.trim().toUpperCase();
    venues.push({
      osmType: el.type,
      osmId: el.id,
      name: name.slice(0, 200),
      kind: kindOf(tags),
      lat,
      lng,
      address: street || null,
      city: tags['addr:city']?.trim() || null,
      country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    });
  }
  return venues;
}

export type SyncDeps = {
  /** Of these covered cells, the ones never synced or synced more than 30 days ago. */
  cellsToSync: (cells: string[]) => Promise<string[]>;
  fetchOverpass: (query: string) => Promise<OverpassResponse>;
  /** Saves the venues of these cells and marks them synced. */
  upsert: (venues: OsmVenue[], cells: string[]) => Promise<void>;
};

export type SyncResult = {
  synced: number;
  skipped: number;
  error?: 'area_too_big' | 'outside_coverage' | 'overpass_unavailable';
};

export async function syncVenues(bounds: Bounds, deps: SyncDeps): Promise<SyncResult> {
  const cells = cellsForBounds(bounds);
  if (cells.length === 0) return { synced: 0, skipped: 0, error: 'area_too_big' };
  const covered = cells.filter((c) => {
    const { lat, lng } = cellCenter(c);
    return inCoverage(lat, lng);
  });
  if (covered.length === 0) return { synced: 0, skipped: 0, error: 'outside_coverage' };

  const toSync = await deps.cellsToSync(covered);
  let synced = 0;
  for (const cell of toSync) {
    try {
      const venues = parseOverpass(await deps.fetchOverpass(overpassQuery(cellBounds(cell))));
      await deps.upsert(venues, [cell]);
      synced++;
    } catch {
      return { synced, skipped: covered.length - toSync.length, error: 'overpass_unavailable' };
    }
  }
  return { synced, skipped: covered.length - toSync.length };
}
