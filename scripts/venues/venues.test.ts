import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  cellBounds,
  cellsForBounds,
  encodeGeohash,
  inCoverage,
  MAX_CELLS,
} from '../../supabase/functions/_shared/venues/geo.ts';
import {
  overpassQuery,
  parseOverpass,
  syncVenues,
  type SyncDeps,
} from '../../supabase/functions/_shared/venues/sync.ts';

test('encodes a point as a geohash', () => {
  assert.equal(encodeGeohash(41.3874, 2.1686, 5), 'sp3e3');
  assert.equal(encodeGeohash(40.7128, -74.006, 5), 'dr5re');
});

test('a cell has the bounds that contain its point', () => {
  const b = cellBounds('sp3e3');
  assert.ok(b.south <= 41.3874 && 41.3874 <= b.north);
  assert.ok(b.west <= 2.1686 && 2.1686 <= b.east);
  assert.ok(b.north - b.south < 0.05 && b.east - b.west < 0.05);
});

test('lists the cells that cover an area', () => {
  const cells = cellsForBounds({ west: 2.15, south: 41.37, east: 2.2, north: 41.4 });
  assert.ok(cells.includes('sp3e3'));
  assert.ok(cells.length > 1 && cells.length <= MAX_CELLS);
  assert.equal(new Set(cells).size, cells.length);
});

test('refuses areas that need more than the maximum of cells', () => {
  assert.deepEqual(cellsForBounds({ west: -10, south: 35, east: 30, north: 60 }), []);
});

test('covers Europe and the USA only', () => {
  assert.equal(inCoverage(41.38, 2.17), true); // Barcelona
  assert.equal(inCoverage(40.71, -74.0), true); // New York
  assert.equal(inCoverage(61.2, -149.9), true); // Anchorage
  assert.equal(inCoverage(-33.9, 151.2), false); // Sydney
  assert.equal(inCoverage(35.68, 139.69), false); // Tokyo
});

test('asks Overpass for bars, pubs, biergartens and breweries in a cell', () => {
  const q = overpassQuery({ south: 41.38, west: 2.16, north: 41.4, east: 2.2 });
  assert.match(q, /\[out:json\]/);
  assert.match(q, /amenity"~"\^\(bar\|pub\|biergarten\)\$"/);
  assert.match(q, /craft"="brewery"/);
  assert.match(q, /41\.38,2\.16,41\.4,2\.2/);
});

test('turns Overpass elements into venues, skipping unnamed ones', () => {
  const venues = parseOverpass({
    elements: [
      {
        type: 'node',
        id: 1,
        lat: 41.38,
        lon: 2.17,
        tags: {
          amenity: 'bar',
          name: 'Bar Marsella',
          'addr:street': 'Carrer de Sant Pau',
          'addr:housenumber': '65',
          'addr:city': 'Barcelona',
          'addr:country': 'ES',
        },
      },
      {
        type: 'way',
        id: 2,
        center: { lat: 41.39, lon: 2.18 },
        tags: { craft: 'brewery', name: 'Garage Beer Co.' },
      },
      { type: 'node', id: 3, lat: 41.4, lon: 2.19, tags: { amenity: 'pub' } },
    ],
  });
  assert.deepEqual(venues, [
    {
      osmType: 'node',
      osmId: 1,
      name: 'Bar Marsella',
      kind: 'bar',
      lat: 41.38,
      lng: 2.17,
      address: 'Carrer de Sant Pau 65',
      city: 'Barcelona',
      country: 'ES',
    },
    {
      osmType: 'way',
      osmId: 2,
      name: 'Garage Beer Co.',
      kind: 'brewery',
      lat: 41.39,
      lng: 2.18,
      address: null,
      city: null,
      country: null,
    },
  ]);
});

function deps(over: Partial<SyncDeps> = {}): SyncDeps & { upserts: unknown[] } {
  const upserts: unknown[] = [];
  return {
    upserts,
    cellsToSync: async (cells) => cells,
    fetchOverpass: async () => ({
      elements: [{ type: 'node', id: 9, lat: 41.38, lon: 2.17, tags: { amenity: 'pub', name: 'P' } }],
    }),
    upsert: async (rows, cells) => {
      upserts.push({ rows, cells });
    },
    ...over,
  };
}

test('syncs only the covered cells that are missing or stale', async () => {
  const d = deps({ cellsToSync: async (cells) => cells.slice(0, 1) });
  const result = await syncVenues({ west: 2.15, south: 41.37, east: 2.2, north: 41.4 }, d);
  assert.equal(result.synced, 1);
  assert.ok(result.skipped > 0);
  assert.equal(d.upserts.length, 1);
});

test('does nothing outside the coverage', async () => {
  const d = deps();
  const result = await syncVenues({ west: 151.1, south: -33.95, east: 151.2, north: -33.9 }, d);
  assert.deepEqual(result, { synced: 0, skipped: 0, error: 'outside_coverage' });
  assert.equal(d.upserts.length, 0);
});

test('reports an Overpass failure without throwing', async () => {
  const d = deps({
    fetchOverpass: async () => {
      throw new Error('timeout');
    },
  });
  const result = await syncVenues({ west: 2.16, south: 41.38, east: 2.17, north: 41.385 }, d);
  assert.equal(result.error, 'overpass_unavailable');
  assert.equal(d.upserts.length, 0);
});

test('refuses an area that is too big', async () => {
  const result = await syncVenues({ west: -10, south: 35, east: 30, north: 60 }, deps());
  assert.equal(result.error, 'area_too_big');
});
