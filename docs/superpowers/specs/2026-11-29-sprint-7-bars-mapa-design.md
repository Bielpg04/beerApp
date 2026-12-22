# Sprint 7 · Bars i mapa — disseny

- **Data:** 2026-11-29
- **US:** US-701 (model de bars i sincronització OSM), US-702 (mapa de bars), US-703 (etiquetar el bar al post), US-206 (on serveixen la cervesa)
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Que cada cervesa pugui dir **on** es va beure, que hi hagi un **mapa de bars** (Europa i USA) que s'omple sol a mesura que la gent el fa servir, i que des d'una cervesa es pugui saber on la serveixen. És la base del crowdsourcing de cartes i preus (S8) i de la verificació per GPS (S9).

## Objectius

- Taula `venues` (bars, pubs, cerveseries, biergartens) amb PostGIS, omplerta des d'OpenStreetMap per cel·les geohash de ~5 km, sota demanda i refrescada cada 30 dies.
- Edge Function `venues-sync`: donada una zona, sincronitza les cel·les que falten amb Overpass. Només Europa i USA, amb límit de peticions per usuari.
- Mapa (MapLibre + OpenFreeMap, amb atribució OSM): bars del que es veu (a partir d'un zoom mínim), agrupats, ubicació actual i fitxa del bar (adreça, cerveses que s'hi han registrat, posts recents d'amics).
- Al crear un post: bars propers per GPS, cerca de bar pel nom, o crear-ne un a la ubicació actual.
- Post amb bar: el mostra la targeta i el detall.
- A la fitxa de cervesa: "On la serveixen" (bars on s'ha registrat, els més propers primer si hi ha ubicació).

## No objectius

- Cartes i preus confirmats per la gent (S8: `venue_beers`, `venue_beer_prices`). Ara "cerveses del bar" = les registrades en posts que puc veure.
- Filtres del mapa (US-704, S8).
- Geocodificació externa (Photon): la cerca de bars és a la nostra BD; si no hi és, se'n crea un.
- Fixar el bar nou amb una agulla al mapa: es crea a la ubicació actual (es podrà moure en una versió posterior).
- Mapa a la web: MapLibre és natiu; a la web el mapa mostra una llista dels bars propers.

## Anti-objectius

- Demanar la ubicació abans que calgui, o enviar-la a tercers.
- Inundar Overpass (servei gratuït i compartit): cel·les en caché 30 dies, límit per usuari i per petició.
- Que un bar creat per un usuari aparegui duplicat si ja hi és (s'avisa de bars propers amb nom semblant).

## Restriccions

- PostGIS ja és a `extensions`. Overpass: `https://overpass-api.de/api/interpreter` (sense clau). OpenFreeMap: estil `https://tiles.openfreemap.org/styles/liberty` (sense clau).
- Mòduls natius nous: `@maplibre/maplibre-react-native` i `expo-location` → cal una build nova (no es pot provar aquí).
- No hi ha Deno en aquest Mac: la lògica de l'Edge Function viu a `supabase/functions/_shared/venues/` i es prova amb `node --test` (com el catàleg); el fitxer d'entrada és cola.

## Disseny

### Dades

- **`venues`**: `id`, `osm_type` + `osm_id` (únics si hi són), `name`, `kind` (`bar` | `pub` | `biergarten` | `brewery` | `other`), `location geography(Point)`, `address`, `city`, `country` (ISO-2), `source` (`osm` | `user`), `created_by`, `created_at`, `updated_at`. Índex GIST. Lectura per a tothom autenticat; escriptura només per funcions.
- **`venue_tiles`** (`geohash` precisió 5, `synced_at`).
- `venues_in_bbox(west, south, east, north, max = 300)` → id, name, kind, lng, lat (amb límit de zona: com a màxim ~0,5° de costat).
- `venues_near(lng, lat, radius_m = 300, max = 20)` → amb `distance_m`, més propers primer.
- `search_venues(q, lng = null, lat = null, max = 20)`: per nom (trigram, sense accents), a prop primer si hi ha posició.
- `create_venue(name, lng, lat, kind = 'bar')` → `uuid`: nom 1–100, a Europa o USA (`outside_coverage`), avís si n'hi ha un amb nom semblant a menys de 100 m (`venue_exists` amb l'id), màxim 10 per usuari i dia.
- `venue_tiles_to_sync(cells text[])` i `venues_upsert(rows jsonb, cells text[])` (només `service_role`).
- **`posts.venue_id`** (null) + `create_post(..., venue_id)` + `get_feed`/`my_tagged_posts` amb `venue_id`, `venue_name`.
- `venue_details(venue_id)`: dades del bar + cerveses registrades (amb recompte, de posts que puc veure) + 10 posts recents d'amics.
- `beer_venues(beer_id, lng = null, lat = null, max = 20)`: bars on s'ha registrat la cervesa (posts que puc veure), amb distància si hi ha posició.

### Edge Function `venues-sync`

`POST { west, south, east, north }` amb sessió → calcula les cel·les geohash-5 que toquen la zona (màxim 12), descarta les de fora d'Europa/USA, demana a la BD quines falten o tenen més de 30 dies, i per a cada una consulta Overpass (`amenity~bar|pub|biergarten`, `craft=brewery`, `microbrewery=yes`) i fa `venues_upsert`. Límit: 20 crides per usuari i hora (taula `venue_sync_calls`). Respon `{ synced, skipped }`.

### App

- Feature nova **`venues`**: API (bbox, near, search, create, details, beer venues, sync), `VenuePicker` (al pas de detalls: "On?" → propers per GPS, cerca, "Crea'l aquí"), `VenueSheet` (fitxa), `MapScreen` (MapLibre: `ShapeSource` amb `cluster`, `UserLocation`, botó "centrar", sincronitza en moure's a zoom ≥ 13; a la web, llista dels bars propers), `BeerVenues` per a la fitxa de cervesa.
- Ubicació: `expo-location` només quan obres el mapa o "On?"; si la denegues, el mapa obre a Barcelona i el selector ofereix només la cerca.
- Esborrany del post: `venue` (id, nom).

## Decisions meves

1. Cel·les geohash-5 (~5 km), refresc 30 dies, 12 cel·les per crida, 20 crides/hora per usuari.
2. A la web no hi ha mapa: llista de bars propers (MapLibre és natiu).
3. Sense Photon: si el bar no hi és, es crea a la ubicació actual.
4. "Cerveses del bar" = cerveses dels posts que puc veure fins a l'S8.
5. Cobertura: rectangles aproximats d'Europa i dels 50 estats.

## Com es provarà

- `node --test`: geohash (codificar, cel·les d'una zona, límits), consulta Overpass i parseig de la resposta, filtre de cobertura.
- pgTAP: `venues_in_bbox`, `venues_near`, `search_venues`, `create_venue` (validacions, duplicat proper, límit), upsert només `service_role`, `create_post` amb bar, `venue_details`, `beer_venues`.
- Jest (MapLibre i `expo-location` simulats): selector de bar, fitxa del bar, mapa (carrega bars del visible, centra), bar a la targeta i al detall, "On la serveixen".
- **No es pot provar aquí:** el mapa natiu, el GPS real i Overpass real (queda per a tu en un mòbil).
