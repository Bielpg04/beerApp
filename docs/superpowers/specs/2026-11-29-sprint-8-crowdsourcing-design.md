# Sprint 8 · Crowdsourcing — disseny

- **Data:** 2026-11-29
- **US:** US-801 (quines cerveses té el bar), US-802 (informar del preu), US-704 (filtrar el mapa), US-304 (el meu historial)
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Que la gent ompli entre tots **la carta i els preus dels bars** (model Waze: cada registre en un bar és una confirmació, i qui hi és pot dir "encara la tenen?"), que el mapa es pugui **filtrar** per "on tenen aquesta cervesa", "de tirador" o "on hi han begut els meus amics", i que cadascú tingui el seu **historial** complet amb filtres.

## Objectius

- `venue_beers`: cervesa + format en un bar, amb vots "la tenen / ja no" i frescor.
- Registrar un post en un bar confirma sola aquella cervesa i format.
- Després de publicar en un bar: "Ajuda a omplir la carta" (es pot saltar) → "Encara la tenen?" Sí/No de les conegudes, afegir-ne i el preu de la que has begut.
- Preus: preu, moneda i volum; a la carta es mostra la mediana dels últims 6 mesos i la data de l'última actualització.
- La fitxa del bar mostra la carta (en lloc de "cerveses registrades").
- Mapa: filtres "Té la cervesa…", "Tirador" i "On han begut els meus amics".
- "El meu historial": tots els meus registres (també els no publicats), agrupats per mes, amb filtres per cervesa, bar, període i amic.

## No objectius

- Comptador de contribucions al perfil (US-803, backlog) i logros (S11).
- Moderació de vots o preus falsos (US-1401): ara, un vot per persona i ítem (l'últim compta) i preus fora de rang rebutjats.
- Calendari visual de l'historial: llista per mesos (el calendari tipus heatmap és a US-1103).
- Conversió de monedes.

## Anti-objectius

- Que una sola persona pugui inflar una cervesa (cada persona compta un cop per ítem).
- Cartes velles que enganyen: una cervesa sense confirmar en 6 mesos, o amb més "ja no" que "la tenen", s'amaga.
- Que el prompt després de publicar sigui pesat: es pot saltar en un toc i no torna a sortir per aquell post.

## Disseny

### Dades

- **`venue_beers`** (`venue_id`, `beer_id`, `serving`; PK de tots tres) i **`venue_beer_votes`** (`venue_id`, `beer_id`, `serving`, `user_id`, `available` boolean, `voted_at`; PK dels quatre: el vot nou substitueix l'antic). Sense escriptura directa.
- `report_venue_beer(venue_id, beer_id, serving, available)`: vota (bar i cervesa han d'existir; cervesa visible per mi).
- Disparador: un post nou amb bar vota `available = true` per l'autor (cervesa i format del post).
- **`venue_beer_prices`** (`id`, `venue_id`, `beer_id`, `serving`, `volume_ml`, `price` numeric(6,2), `currency` char(3), `reported_by`, `reported_at`). `report_price(venue_id, beer_id, serving, price, currency, volume_ml = null)`: preu 0,30–100, moneda de la llista suportada (EUR, USD, GBP, CHF, DKK, SEK, NOK, PLN, CZK, HUF, RON, BGN, ISK, TRY), màxim 1 preu per persona, ítem i dia (el nou substitueix).
- `venue_menu(venue_id)`: cervesa, format, vots dels últims 6 mesos (sí/no), última confirmació, mediana de preu (6 mesos, mateixa moneda majoritària) i volum més habitual, data de l'últim preu, el meu vot; només els ítems "vius" (confirmats en 6 mesos i sí ≥ no), els més confirmats primer.
- `venue_details` passa a portar la carta (`menu`) en lloc de `beers`.
- **Filtres del mapa:** `venues_in_bbox(..., beer_id = null, serving = null, friends_only = false)`: amb cervesa o format, només bars amb un ítem viu que hi encaixi; `friends_only` = bars amb posts meus o d'amics que puc veure.
- **Historial:** `my_history(beer_id, venue_id, friend_id, since, until, before_consumed_at, before_id, max = 30)`: els meus posts (tots), per data de consum, amb cervesa, bar, foto i etiquetats; `friend_id` = posts on l'he etiquetat.

### App

- Feature `venues`: `VenueMenu` (carta amb "la tenen?" per ítem, preu mediana i data), `MenuUpdateScreen` a `/venue/[id]/update?beer=&serving=` (confirma/nega les conegudes, afegeix una cervesa amb el cercador de cerveses, preu de la teva), filtres al mapa (xips + selector de cervesa).
- Detall del post (meu, amb bar, de les últimes 24 h): targeta "Ajuda a omplir la carta de {bar}" → `/venue/[id]/update`; "Ara no" l'amaga per a aquell post (guardat al dispositiu). Després de publicar en un bar, el detall s'obre amb la targeta visible.
- Feature `posts`: `HistoryScreen` a `/history` (enllaç al perfil "El meu historial"): llista per mesos, xips de filtres (cervesa, bar, període: aquest mes / aquest any / sempre, amic) i paginació.

## Decisions meves

1. Un vot per persona i ítem; l'últim compta. "Viu" = confirmat en 6 mesos i sí ≥ no (en 6 mesos).
2. Post en un bar = vot "la tenen" automàtic.
3. Prompt com a targeta al detall del post (no un full que salta sol), que es pot amagar.
4. Preu: mediana de 6 mesos en la moneda més reportada; 0,30–100.
5. Historial com a llista per mesos; el calendari visual va amb les stats (S10).

## Com es provarà

- pgTAP: vots (substitució, comptatge, cervesa invisible), disparador del post, preus (rang, moneda, un per dia), `venue_menu` (frescor, mediana, el meu vot), filtres de `venues_in_bbox`, `my_history` (filtres, cursor, no publicats inclosos).
- Jest: carta, pantalla d'actualitzar la carta, targeta del post (amagar), filtres del mapa, historial (filtres, mesos, paginació).
