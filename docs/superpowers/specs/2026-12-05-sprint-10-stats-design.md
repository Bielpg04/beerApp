# Sprint 10 · Stats — disseny

- **Data:** 2026-12-05
- **US:** US-1101 (stats bàsiques), US-1102 (percentatges del catàleg), US-1103 (stats avançades)
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Que cadascú vegi **què ha begut** en números: quantes cerveses i quines, quins països, estils i cerveseres, quin percentatge del catàleg ha provat, quan beu i amb qui. Els logros de l'S11 es basaran en aquestes mateixes consultes.

## Objectius

- **Bàsiques (US-1101):** registres, cerveses úniques, litres estimats, països, estils, cerveseres i bars visitats.
- **Percentatges (US-1102):** % del catàleg begut, en total i per país, cervesera i estil, amb barres de progrés. Tocar un grup obre les seves cerveses, amb ✓ a les que ja has begut.
- **Avançades (US-1103):**
  - calendari tipus heatmap de l'últim any;
  - ratxa més llarga i ratxa actual (dies seguits);
  - dia de la setmana i hora preferits;
  - top 5 de cerveses i de bars;
  - company habitual (l'amic que més etiquetes);
  - mapa personal dels bars visitats.
- Pantalla `/stats` (la meva) i `/stats?user=<id>` (la d'algú altre, comptant només el que puc veure), enllaçada des del perfil.

## No objectius

- Comparar-me amb un amic (US-1104, backlog).
- Gràfics amb una llibreria: les barres i el heatmap es dibuixen amb vistes (sense dependència nova).
- Stats materialitzades: es calculen a demanda (amb els índexs que ja hi ha n'hi ha prou a aquesta escala).

## Disseny

### Dades

- **`get_user_stats(user_id, tz = 'Europe/Madrid')`** → un jsonb amb:
  - **Bàsiques:** `posts`, `unique_beers`, `liters`, `countries`, `styles`, `breweries`, `venues`.
  - **Calendari:** `days` (`{ "2026-12-01": 2, … }` de l'últim any), `longest_streak`, `current_streak`.
  - **Hàbits:** `weekdays` (0–6), `hours` (0–23).
  - **Tops:** `top_beers`, `top_venues`, `companion` (l'amic que més he etiquetat, amb recompte).
  - **Mapa:** `visited_venues` (id, nom, posició, recompte).
  - Del meu perfil, tots els meus posts. D'algú altre, només els posts que puc veure, i res si el seu perfil és privat i no som amics.
  - Litres: suma de `volume_ml`; si no n'hi ha, 330 ml.
  - País, estil i cervesera surten de la cervesa. Si no té cervesera, es compta la marca.
- **`catalog_progress(user_id, dimension, max = 50)`** (`dimension` = `total` | `country` | `brewery` | `style`) → `key`, `label`, `drunk`, `total`.
  - El catàleg són les cerveses aprovades i no fusionades.
  - Els grups surten ordenats per cerveses begudes; només els que en tenen alguna (i sempre el total).
- **`catalog_group_beers(user_id, dimension, key, max = 200)`** → les cerveses del grup amb `drunk` (boolean): primer les begudes, després per nom.

### App (feature nova `stats`)

- `StatsScreen`: targetes de les bàsiques; secció "Del catàleg" amb barres (total, països, cerveseres i estils, cadascun amb el top 5 i "Veure-ho tot"); calendari heatmap; ratxes; barres de dia i hora; tops; company habitual; mapa personal.
  - El mapa personal fa servir MapLibre (feature `venues`); a la web, una llista.
- `/stats/group?user=&dimension=&key=`: les cerveses del grup amb ✓, que obren la fitxa.
- Al perfil (meu i d'altres): "Estadístiques".

## Decisions meves

1. Volum per defecte de 330 ml quan no s'ha indicat.
2. Ratxa = dies naturals seguits amb almenys un registre, a la zona horària de l'usuari (per defecte Europe/Madrid; l'app envia la seva).
3. Els grups de percentatge només inclouen grups on has begut alguna cervesa (el total, sempre).
4. Sense llibreria de gràfics.

## Com es provarà

- **pgTAP:** bàsiques (litres per defecte, comptes), calendari i ratxes, hàbits, tops i company, visibilitat (privat, no amic, bloquejat), percentatges i cerveses d'un grup.
- **Jest:** targetes, barres de percentatge, heatmap (dies i intensitat), detall d'un grup, perfil privat sense stats.
