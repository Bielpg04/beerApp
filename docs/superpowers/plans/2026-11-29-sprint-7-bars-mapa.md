# Sprint 7 · Bars i mapa — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Bars d'OSM sota demanda, mapa amb fitxa de bar, bar al post i "on la serveixen" a la fitxa de cervesa.

**Spec:** `docs/superpowers/specs/2026-11-29-sprint-7-bars-mapa-design.md`

## Global Constraints

- Dependències noves (amb `npx expo install`): `@maplibre/maplibre-react-native`, `expo-location`. Cap altra.
- Lògica de l'Edge Function a `supabase/functions/_shared/venues/` (TS sense dependències de Deno), provada amb `node --test` des de `scripts/venues/`.
- Escriptures per funcions; `venues_upsert` només `service_role`. Errors `P0001` estables. pgTAP en BD temporal.
- Textos a ca/es/en (`venues.*`). Permís d'ubicació amb text clar a `app.json`.
- Git: una PR per US (no per subtasca) per estalviar esperes de CI: `task/…-t1-…` (amb totes les subtasques de la US) → _squash_ a `feature/…`; US → `main` obertes. Ordre: US-701 → US-703 → US-702 → US-206.

## Review Focus

1. **Denegar la ubicació** → el mapa obre a Barcelona i el selector de bar només ofereix cercar. _Task 6/8._
2. **Zona enorme (zoom baix)** → no es demanen bars ni es crida Overpass. _Task 2/8._
3. **Overpass falla o tarda** → la funció respon error controlat i el mapa continua amb el que té. _Task 2._
4. **Crear un bar que ja existeix a 50 m** → `venue_exists` i l'app proposa el que hi ha. _Task 4/6._
5. **Post amb bar d'un amic** → el bar surt a la targeta del feed i al detall. _Task 7._

---

## Fase 0 · `docs/sprint-7-design` (des de `feature/us-1001-cercador-unificat`): spec, pla, subtasques (`--tasks S7`).

## Fase A · US-701

- **Task 1 (T1)** `venues`, `venue_tiles`, índex GIST, `venues_in_bbox`, `venues_near`; pgTAP `240_venues`.
- **Task 2 (T2)** `_shared/venues/` (geohash, cel·les, consulta i parseig Overpass) + `venues-sync/index.ts` + `venues_upsert`, `venue_tiles_to_sync`; `node --test`.
- **Task 3 (T3)** Cobertura Europa/USA + `venue_sync_calls` (20/hora); tests.
- **Task 4 (T4)** `search_venues`, `create_venue`; pgTAP.

## Fase B · US-703

- **Task 5 (T1)** `posts.venue_id`, `create_post(..., venue_id)`, `get_feed`/`my_tagged_posts` amb bar; pgTAP.
- **Task 6 (T1–T3 app)** `VenuePicker` al pas de detalls: propers per GPS, cerca pel nom, crear-lo aquí (amb avís de duplicat); esborrany `venue`.
- **Task 7 (targeta)** Bar a `PostCard` i al detall (enllaç a la fitxa del bar).

## Fase C · US-702

- **Task 8 (T1–T3)** Pestanya Mapa: MapLibre + OpenFreeMap + atribució, bars del visible (zoom ≥ 13) agrupats, ubicació actual i "centrar", sincronització en moure's; llista a la web.
- **Task 9 (T4)** `venue_details` + fitxa del bar (full inferior i `/venue/[id]`).

## Fase D · US-206

- **Task 10 (T1)** `beer_venues` + "On la serveixen" a la fitxa de cervesa, amb enllaç al mapa.

## Final

Proves a la web (selector i llistes); revisió; PRs de les US a `main`. El mapa natiu i el GPS queden per provar en un mòbil.
