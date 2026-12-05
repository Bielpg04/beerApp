# Sprint 12 · Compliment i beta — disseny

- **Data:** 2026-12-05
- **US:**
  - US-1401 (reportar contingut i usuaris);
  - US-1402 (esborrar el compte);
  - US-1403 (RGPD);
  - US-1404 (consum responsable);
  - US-1501 (fitxes de les stores);
  - US-1502 (beta tancada).
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Que l'app pugui passar la revisió d'Apple i Google i que els amics de la beta la puguin provar amb garanties:

- es pot reportar contingut i un administrador hi pot actuar;
- cadascú pot esborrar el compte i descarregar les seves dades;
- hi ha política de privacitat i avís de consum responsable;
- les fitxes de les stores estan escrites;
- els errors arriben a Sentry.

## Disseny

### Reportar (US-1401)

- **`reports`:** `id`, `reporter_id`, `target_type` (`post` | `comment` | `user`), `post_id` / `comment_id` / `user_id`, `reason`, `details` (≤ 500), `status` (`open` | `dismissed` | `actioned`), `created_at`, `resolved_by`, `resolved_at`.
  - `reason`: `spam`, `offensive`, `inappropriate` o `other`.
- **`report_content(target_type, target_id, reason, details)`:**
  - Només sobre el que puc veure (`can_see_post`, `comment_visible_to`, perfil no bloquejat), mai sobre el que és meu.
  - Un sol report obert per persona i objectiu; repetir-lo no dona error.
- **Administradors (`app_admins`, ja existeix):**
  - `open_reports()`: els reports oberts agrupats per objectiu, amb un resum (text del post o comentari, autor, motius, quantes persones l'han reportat).
  - `resolve_report(target_type, target_id, action)`: tanca tots els reports oberts de l'objectiu.
    - `action` = `dismiss` el descarta;
    - `action` = `delete` esborra el post o el comentari;
    - un usuari no es pot esborrar, només descartar-ne el report (vegeu decisions).
- **App:**
  - "Reporta" al detall d'un post, a cada comentari (que no sigui meu) i al perfil d'algú. Obre un full amb els motius i un camp opcional.
  - Després de reportar, un missatge de gràcies que recorda que també el pots bloquejar.
  - `/admin/reports` per als administradors, enllaçat des del perfil, com la revisió de cerveses.

### Esborrar el compte (US-1402)

- **Edge Function `delete-account`** (amb el JWT de l'usuari):
  1. esborra els fitxers de `avatars/<uid>/` i `post-photos/<uid>/`;
  2. esborra l'usuari d'auth.
  - Tot el que en depèn s'esborra en cascada. Les cerveses que va proposar queden al catàleg sense autor.
  - La lògica és a `_shared/account/`, provada amb `node --test`.
- **App:** "Esborra el compte" a Editar perfil, amb una confirmació que explica que és irreversible. Després tanca la sessió.

### RGPD (US-1403)

- `docs/legal/privacy.md` i `docs/legal/terms.md`, en català i anglès, servits per GitHub Pages des de `docs/`.
- L'app enllaça la política i els termes des de "Sobre l'app" i des de l'onboarding.
- **`export_my_data()`** → jsonb amb:
  - perfil i posts (amb fotos i verificació);
  - comentaris, reaccions, amistats i etiquetes;
  - vots i preus, logros i notificacions;
  - preferències, reports fets i bloquejos.
  - **App:** "Descarrega les meves dades" a Editar perfil. Escriu un `.json` i obre el full de compartir.
- **Consentiments:**
  - els textos dels permisos (càmera, fotos, ubicació i notificacions) es tradueixen a ca/es/en a iOS, amb `locales` a `app.json`;
  - la notificació ja es demana amb una explicació (S11);
  - la ubicació es demana només quan l'usuari obre el mapa o tria un bar.

### Consum responsable (US-1404)

- Un avís a l'onboarding (pantalla d'edat) i una secció a "Sobre l'app": "Beu amb moderació. Aquesta app no anima a beure més." Inclou un enllaç a informació oficial.

### Fitxes de les stores (US-1501)

- `docs/store/listing.md`:
  - nom, subtítol, descripció curta i llarga, i paraules clau (ca/es/en);
  - respostes de classificació d'edat: 17+ a l'App Store (referències freqüents a alcohol) i IARC a Google Play (alcohol: sí);
  - els permisos i per a què serveixen;
  - la llista de captures que cal fer.
- **Icona, splash i captures:** les has de fer tu; el document diu quines.

### Beta tancada (US-1502)

- **Sentry** (`@sentry/react-native`): s'inicialitza només si hi ha `EXPO_PUBLIC_SENTRY_DSN`, sense enviar dades personals (`sendDefaultPii: false`). Sense DSN, no fa res.
- **Feedback:** plantilla d'issue `beta-feedback` a `.github/ISSUE_TEMPLATE/` i etiqueta `beta-feedback`. L'app enllaça "Envia comentaris" des de "Sobre l'app".
- **TestFlight i Google Play Internal Testing:** passos a `docs/RELEASING.md`. Els has de fer tu (comptes de desenvolupador).

## No objectius

- Suspendre o esborrar usuaris des del panell d'admin.
- Moderació automàtica.
- Període de gràcia per recuperar un compte esborrat.

## Decisions meves

1. Reportar no amaga el contingut a qui reporta. Per deixar-lo de veure, hi ha el bloqueig, que l'app suggereix just després.
2. Els administradors poden esborrar posts i comentaris, però no usuaris. Un usuari reportat es pot bloquejar; suspendre comptes queda per al backlog.
3. L'esborrat del compte és immediat i definitiu (sense període de gràcia), i les cerveses proposades queden al catàleg sense autor.
4. Política i termes a GitHub Pages: **cal activar Pages des de `docs/` (ho has de fer tu)**. Els textos són una base raonable, **no assessorament legal**.
5. Sentry només amb DSN, i sense pujar source maps encara: això necessita un token de Sentry a EAS.
6. Tres PRs, una per bloc: reports (US-1401); compte i dades (US-1402 i US-1403); compliment i beta (US-1404, US-1501 i US-1502).

## Com es provarà

- **pgTAP:**
  - reportar (visibilitat, el propi, duplicats, motius);
  - administrar (només admins; descartar i esborrar);
  - esborrar un usuari amb de tot (cascades);
  - exportar (només les meves dades).
- **node:** esborrat del compte (fitxers de les dues carpetes, l'usuari, errors).
- **Jest:**
  - full de report i panell d'admin;
  - esborrar el compte i descarregar les dades;
  - avís de consum responsable i enllaços legals;
  - Sentry sense DSN.
- **No es pot provar aquí:**
  - Sentry real;
  - el full de compartir natiu;
  - les fitxes publicades.
