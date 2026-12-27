import { test } from 'node:test';
import assert from 'node:assert/strict';

import { fetchBreweries, toBreweryRow, type ObdbBrewery } from './obdb.ts';

const KRONACH: ObdbBrewery = {
  id: 'ae7b3174-8be8-4d53-a3a5-9b8240970eea',
  name: 'Brauerei Antla',
  city: 'Kronach',
  country: 'Germany',
  longitude: 11.327765,
  latitude: 50.241246,
  website_url: 'http://www.antla.de',
};

test('toBreweryRow maps an Open Brewery DB brewery in scope', () => {
  assert.deepEqual(toBreweryRow(KRONACH), {
    obdb_id: 'ae7b3174-8be8-4d53-a3a5-9b8240970eea',
    name: 'Brauerei Antla',
    name_key: 'antla',
    country: 'DE',
    city: 'Kronach',
    website: 'http://www.antla.de',
    longitude: 11.327765,
    latitude: 50.241246,
  });
});

test('toBreweryRow keeps only Europe and the United States', () => {
  assert.equal(toBreweryRow({ ...KRONACH, country: 'Japan' }), null);
  assert.equal(toBreweryRow({ ...KRONACH, country: 'England' })?.country, 'GB');
  assert.equal(toBreweryRow({ ...KRONACH, country: 'Scotland' })?.country, 'GB');
  assert.equal(toBreweryRow({ ...KRONACH, country: 'United States' })?.country, 'US');
});

test('toBreweryRow drops missing coordinates and empty names', () => {
  const row = toBreweryRow({ ...KRONACH, longitude: null, latitude: null, website_url: null });
  assert.equal(row?.longitude, null);
  assert.equal(row?.latitude, null);
  assert.equal(row?.website, null);
  assert.equal(toBreweryRow({ ...KRONACH, name: '  ' }), null);
});

test('fetchBreweries reads the whole dataset the project publishes', async () => {
  const urls: string[] = [];
  const fakeFetch = async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify([KRONACH, { ...KRONACH, id: 'b' }]));
  };
  const all = await fetchBreweries(fakeFetch);
  assert.deepEqual(
    all.map((b) => b.id),
    ['ae7b3174-8be8-4d53-a3a5-9b8240970eea', 'b'],
  );
  assert.deepEqual(urls, [
    'https://raw.githubusercontent.com/openbrewerydb/openbrewerydb/master/breweries.json',
  ]);
});

test('fetchBreweries fails loudly on an HTTP error', async () => {
  await assert.rejects(
    fetchBreweries(async () => new Response('nope', { status: 503 })),
    /503/,
  );
});

test('fetchBreweries fails loudly when the dataset is not a list of breweries', async () => {
  for (const body of ['[]', '{"message":"moved"}']) {
    await assert.rejects(
      fetchBreweries(async () => new Response(body)),
      /no breweries/,
    );
  }
});
