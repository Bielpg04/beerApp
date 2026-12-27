# Fitxes de les stores (US-1501)

Textos i material gràfic per a App Store Connect i Google Play Console. Les captures d'iPhone ja hi són; el que queda per fer és a la llista del final.

## Noms i textos

|                                        | Català                                                                        | Español                                                                     | English                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Nom** (30)                           | BeerApp                                                                       | BeerApp                                                                     | BeerApp                                                             |
| **Subtítol** (App Store, 30)           | Les teves cerveses i amics                                                    | Tus cervezas y amigos                                                       | Your beers and friends                                              |
| **Descripció curta** (Google Play, 80) | Registra les cerveses que proves, comparteix-les amb amics i descobreix bars. | Registra las cervezas que pruebas, compártelas con amigos y descubre bares. | Log the beers you try, share them with friends and discover bars.   |
| **Paraules clau** (App Store, 100)     | cervesa,cerveses,bar,amics,tast,diari,artesana,mapa,assoliments,estadístiques | cerveza,cervezas,bar,amigos,cata,diario,artesana,mapa,logros,estadísticas   | beer,beers,bar,friends,tasting,journal,craft,map,achievements,stats |

### Descripció llarga

**Català**

> BeerApp és el teu diari de cerveses, per compartir amb els amics.
>
> - Registra cada cervesa en segons: escaneja el codi de barres o cerca-la entre milers del catàleg, i afegeix-hi foto, format, bar i amb qui eres.
> - Mira què beuen els teus amics al feed, reacciona-hi i comenta.
> - Descobreix bars al mapa i quines cerveses hi serveixen, segons la comunitat.
> - Consulta les teves estadístiques: països, estils, ratxes i el percentatge del catàleg que has provat.
> - Desbloqueja assoliments i verifica els teus registres.
>
> Tu decideixes qui veu el teu perfil (públic o només amics). Pots descarregar les teves dades i esborrar el compte des de l'app.
>
> Beu amb moderació. Només per a persones amb l'edat legal per beure.

**Español**

> BeerApp es tu diario de cervezas para compartir con amigos.
>
> - Registra cada cerveza en segundos: escanea el código de barras o búscala entre miles del catálogo, y añade foto, formato, bar y con quién estabas.
> - Mira qué beben tus amigos en el feed, reacciona y comenta.
> - Descubre bares en el mapa y qué cervezas sirven, según la comunidad.
> - Consulta tus estadísticas: países, estilos, rachas y el porcentaje del catálogo que has probado.
> - Desbloquea logros y verifica tus registros.
>
> Tú decides quién ve tu perfil (público o solo amigos). Puedes descargar tus datos y borrar la cuenta desde la app.
>
> Bebe con moderación. Solo para personas con la edad legal para beber.

**English**

> BeerApp is your beer journal, made to share with friends.
>
> - Log every beer in seconds: scan the barcode or search thousands in the catalogue, and add a photo, serving, bar and who you were with.
> - See what your friends are drinking in the feed, react and comment.
> - Discover bars on the map and which beers they pour, according to the community.
> - Check your stats: countries, styles, streaks and how much of the catalogue you've tried.
> - Unlock achievements and verify your logs.
>
> You choose who sees your profile (public or friends only). You can download your data and delete your account in the app.
>
> Drink in moderation. Only for people of legal drinking age.

## Classificació d'edat

- **App Store (18+):**
  - "Consum o referències a alcohol, tabac o drogues": **Freqüent**, que dona [18+](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/).
  - Contingut generat per usuaris: **Sí**. Té report (posts, comentaris i usuaris), bloqueig i moderació (`/admin/reports`).
  - La resta: **Cap**.
- **Google Play (qüestionari IARC):**
  - Categoria: Social / Estil de vida.
  - Alcohol: **sí, se'n mostra el consum** (sense venda).
  - Interacció entre usuaris: **sí**.
  - Comparteix la ubicació: **no** amb altres usuaris (només el bar triat en un post).
  - Públic objectiu: **18+**.
- **Restricció d'edat a l'app:** l'onboarding demana la data de naixement i el país, i bloqueja qui no té l'edat legal per beure.

## Permisos i per a què serveixen

| Permís           | Per a què                                                      | On es demana                    |
| ---------------- | -------------------------------------------------------------- | ------------------------------- |
| Càmera           | Foto de perfil, foto de la cervesa i escanejar codis de barres | En fer servir aquestes funcions |
| Fotos            | Triar una foto de perfil o de la cervesa                       | No en demana: tria el sistema   |
| Ubicació (en ús) | Bars a prop i verificar el registre                            | En obrir el mapa o triar un bar |
| Notificacions    | Sol·licituds, reaccions, comentaris, etiquetes i assoliments   | "Activa les notificacions push" |

Els textos (ca/es/en) són a `app/locales/permissions/*.json` (iOS) i a `app/app.json`.

## Privacitat a les stores

- **App Store:** "App Privacy". Dades vinculades a l'usuari: informació de contacte (correu), contingut de l'usuari (fotos i text), identificadors (ID d'usuari), ubicació aproximada i diagnòstics (si actives Sentry). No hi ha rastreig.
- **Google Play:** "Data safety". Les mateixes dades; xifrades en trànsit; es poden esborrar des de l'app.
- **URL de la política:** `https://bielpg04.github.io/beerApp/legal/privacy.html`. Cal activar GitHub Pages des de `main` → `/docs`.

## Material gràfic

A `docs/store/assets/`:

- **Icona:** `icon-1024.png` (App Store, sense transparència) i `icon-512-google-play.png`. Pinta d'ambre amb escuma sobre fons _stout_ (`#1A1410`), amb els colors del tema.
- **Gràfic destacat** 1024×500 (Google Play): `feature-graphic-ca.png`, `-es.png` i `-en.png`.

L'app fa servir la mateixa icona: `app/assets/images/` (Android adaptativa i monocroma, splash i favicon) i `app/assets/expo.icon/` (iOS, capa `glass.svg`). El splash és la pinta sobre `#1A1410`.

Per canviar-la: edita `source/generate-svgs.mjs`, executa `node docs/store/assets/source/generate-svgs.mjs <carpeta>` i rasteritza els SVG a les mides de sobre. Els fons transparents (Android i splash) han de quedar transparents.

## Material que has de fer tu

- [x] **Captures d'iPhone** de 6,9" (1320 × 2868), en ca, es i en, a [`screenshots/`](screenshots): feed, nova cervesa, fitxa, mapa, estadístiques i assoliments. Apple redueix les de 6,9" per als altres iPhone. Són de l'app amb les dades de demostració, sense fotos de marques reals.
- [ ] **Captures d'Android** (telèfon, mínim 2), les mateixes pantalles: cal un Android o un emulador.
- [ ] Compte de prova per a App Review: `review@beerapp.example`, que crea `scripts/demo/seed.ts` al projecte de producció ([com es fa](../RELEASING.md#compte-de-demostració)). A "App Review Information", posa-hi l'usuari i la contrasenya, i a les notes: _Tap "I have a password" on the welcome screen._
