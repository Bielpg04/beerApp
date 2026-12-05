# Sprint 6 · Etiquetes + cercador — disseny

- **Data:** 2026-11-28
- **US:** US-601 (etiquetar amics), US-602 (gestionar on m'han etiquetat), US-1001 (cercador unificat), US-203 (afegir una cervesa que no existeix)
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Que un post digui **amb qui** eres, que qui hi surt ho pugui gestionar o registrar la seva, que es pugui **trobar qualsevol cosa** (persones i cerveses) des d'un sol lloc, i que una cervesa que no és al catàleg no impedeixi registrar-la.

## Objectius

- Etiquetar amics al crear un post; surten a la targeta del feed i al detall.
- "On m'han etiquetat" al meu perfil; treure'm d'una etiqueta; "Jo també hi era → registra la meva" (nou esborrany amb la data i les persones).
- Pestanya Cerca: un sol camp, pestanyes Tot · Persones · Cerveses, resultats mentre escrius, tolerant a errors; cerques recents; accions directes (afegir amic, obrir cervesa).
- Afegir una cervesa nova (nom, marca, % alcohol, codi de barres opcional) amb avís de possibles duplicats; queda `pending` i només la veu qui la crea; cua de revisió per a administradors.

## No objectius

- Notificació "X t'ha etiquetat" (US-602-T1) → S11, quan existeixin les notificacions. Ara, "On m'han etiquetat" al perfil en fa de safata.
- Editar les etiquetes d'un post ja publicat (només en crear-lo).
- Bars al cercador (S7), cerca per estil o país.
- Panell d'administració complet (US-1401, S12): ara només la cua de cerveses pendents.

## Anti-objectius

- Etiquetar algú que no és amic, o que m'ha bloquejat / he bloquejat.
- Que les etiquetes ensenyin un post a qui no el pot veure.
- Que una cervesa pendent d'un altre surti a cerques o fitxes.
- Duplicar cerveses que ja hi són perquè no s'ha avisat.

## Disseny

### Dades

- **`post_tags`** (`post_id`, `user_id`, `created_at`; PK; cascades). Sense escriptura directa. Lectura per funcions.
  - `create_post(..., tagged_user_ids uuid[] = '{}')`: cada etiquetat ha de ser amic acceptat i sense bloqueig (`invalid_tag`); màxim 10 (`too_many_tags`); sense repetits ni jo mateix.
  - `remove_my_tag(post_id)`: em trec d'un post.
  - `get_feed` i `post_tags_of(post_id)`: etiquetats visibles (sense bloquejats), per nom.
  - `my_tagged_posts(before_created_at, before_id, max)`: posts que puc veure on estic etiquetat, mateixes columnes que `get_feed`.
- **`search(q, kind = 'all', max = 20)`** → `kind` (`person` | `beer`), `id`, `title`, `subtitle`, `image`, `relationship` (persones). Persones: `username` o nom visible per similitud trigram (sense accents), prefix exacte primer; sense mi ni bloquejats; només onboarding fet. Cerveses: `search_beers` primer i, si en dona menys de `max`, completa per similitud trigram amb `brand name` (≥ 0,3). Mínim 2 caràcters.
- **Cerveses d'usuari:** `create_beer(name, brand, abv = null, barcode = null) → uuid`: `source = 'user'`, `status = 'pending'`, `created_by = jo`; nom i marca 1–100; % alcohol 0–70; el codi de barres (8–14 xifres) no pot existir ja (`barcode_taken`); més de 20 pendents meves → `too_many_pending`. `possible_duplicates(name, brand)` = `search` de cerveses aprovades amb `brand name`, màxim 5.
- **Administradors:** taula `app_admins(user_id)` (s'omple a mà per SQL). `am_i_admin()`. `pending_beers()` i `review_beer(beer_id, approve boolean, merge_into uuid = null)`: aprovar, rebutjar (s'esborra si no té posts; si en té, es fusiona amb `merge_into` obligatori) o fusionar amb una existent (`merge_beers`). Tot `admin_only` si no ho ets.

### App

- **Etiquetes (feature `posts` + `social`):** l'esborrany guarda `tagged` (persones). Al pas de detalls, "Amb qui?" obre un selector d'amics (`FriendPicker` de `social`, compost per la ruta) amb cerca dins la llista. `PostCard` i el detall mostren "amb Bea i Carles" (enllaços). Al detall, si hi surto: "Treure'm l'etiqueta" i "Jo també hi era" → nou esborrany amb data, persones (l'autor + els altres etiquetats, menys jo) i pas "cervesa".
- **Perfil:** "On m'han etiquetat" (llista com el feed) al meu perfil.
- **Cerca (feature nova `search`):** pestanya Cerca amb camp, pestanyes, resultats (debounce 300 ms), "Recents" (últimes 10 cerques, AsyncStorage) quan el camp és buit, persones amb "Afegeix" i cerveses que obren la fitxa. L'escàner continua a la pestanya.
- **Cervesa nova (feature `beers`):** `/beer/new` (`?name=`, `?barcode=`) amb formulari i "Potser és alguna d'aquestes?" mentre escrius; en desar, obre la fitxa (amb "Pendent de revisió"). Hi porten: "No la trobem" del flux de crear post, l'escàner quan no troba el codi i la cerca sense resultats. Si es crea des del flux de post, la tria directament.
- **Revisió:** `/admin/beers` només per a administradors (enllaç al perfil si `am_i_admin`): llista de pendents amb Aprova / Rebutja / Fusiona (cerca la bona).

## Decisions meves

1. La notificació d'etiqueta va a l'S11; "On m'han etiquetat" n'és la safata mentrestant.
2. Les etiquetes es posen en crear el post i no s'editen després (l'etiquetat sí que se'n pot treure).
3. Un etiquetat només veu el post si el pot veure (és amic, i si l'autor no l'ha publicat al feed, no el veu).
4. "Jo també hi era" copia data i persones, no la cervesa.
5. Màxim 10 etiquetes per post; 20 cerveses pendents per usuari.
6. Administradors per taula `app_admins`, sense pantalla per gestionar-los.

## Com es provarà

- pgTAP: etiquetes (només amics, bloquejats, límit, treure'm, visibilitat, `my_tagged_posts`); `search` (persones per nom i usuari amb errors tipogràfics, cerveses amb i sense trigram, bloquejats, mínim); `create_beer` (validacions, pendent visible només per a mi, codi repetit); revisió (només admins, aprovar, rebutjar, fusionar).
- Jest: selector d'amics, etiquetes a la targeta i al detall, treure'm, "Jo també hi era", "On m'han etiquetat", pantalla de cerca (pestanyes, recents, accions), formulari de cervesa (duplicats, errors), revisió.
- Web local amb dos usuaris.
