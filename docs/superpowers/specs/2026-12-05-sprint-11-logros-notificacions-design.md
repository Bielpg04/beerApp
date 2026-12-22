# Sprint 11 · Logros i notificacions — disseny

- **Data:** 2026-12-05
- **US:** US-1201 (motor de logros), US-1202 (mostrar logros), US-1301 (notificacions in-app), US-1302 (push)
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Recompensar el que fa la gent amb l'app (provar cerveses noves, països, bars, ajudar amb les cartes, verificar) amb **logros**, i avisar-la del que passa (sol·licituds, reaccions, comentaris, etiquetes, logros) **dins l'app i amb push**.

## Disseny

### Logros (US-1201, US-1202)

- **Taula `achievements`:** `code`, `metric`, `threshold`, `prestige`, `icon`, `sort_order`. Els noms i les descripcions es tradueixen a l'app (`achievements.<code>`).
- **Mètriques** (`achievement_metrics(user_id)`, sobre els meus posts):
  - `posts`, `unique_beers`, `countries`, `styles`, `venues`;
  - `loyal_venue`: el màxim de cops que he begut al mateix bar;
  - `social_posts`: posts amb algú etiquetat;
  - `contributions`: vots de carta i preus;
  - `verified_posts`;
  - `weekend_streak`: caps de setmana seguits amb algun registre;
  - `complete_brewery`: si he begut totes les cerveses d'alguna cervesera que en tingui almenys 5.
- **Prestigi:** els logros de prestigi compten només els posts 🟢 (`counts_for_prestige`).
- **Llista inicial (31):**
  - primera cervesa;
  - 10, 50, 100 i 500 cerveses úniques;
  - 5, 10 i 25 països;
  - 5 i 10 estils;
  - 10 i 50 bars;
  - Fidel (10 al mateix bar);
  - Social (10 posts amb amics);
  - Waze cerveser (25 aportacions);
  - Verificat (10 i 50 🟢);
  - ratxa de 4 i de 12 caps de setmana;
  - Completista;
  - 25, 100 i 500 registres;
  - prestigi: 10 i 50 úniques 🟢, 5 països 🟢, 10 bars 🟢;
  - 3 i 10 estils 🟢.
- `user_achievements` (`user_id`, `code`, `unlocked_at`, `seen_at`). `evaluate_achievements(user_id)` desbloqueja els que ja es compleixen i retorna els nous. La criden disparadors quan hi ha un post nou, un canvi de verificació, una etiqueta, un vot o un preu.
- `user_achievement_list(user_id)`: tots els logros, amb `unlocked_at` i el progrés (valor i llindar). D'altres usuaris, només si puc veure'n les stats.
- `unseen_achievements()` i `mark_achievements_seen()`, per mostrar l'avís de logro nou.
- **App:**
  - "Logros" al perfil, meu i d'altres: els desbloquejats, i els bloquejats en gris amb barra de progrés.
  - Després de publicar, si hi ha logros nous, un full "Logro nou!" que els marca com a vistos.

### Notificacions in-app (US-1301)

- **`notifications`** (`id`, `user_id`, `type`, `actor_id`, `post_id`, `comment_id`, `achievement_code`, `created_at`, `read_at`).
  - Tipus: `friend_request`, `friend_accepted`, `reaction`, `comment`, `reply`, `tag`, `achievement`.
- **Disparadors** a `friendships`, `reactions`, `comments`, `post_tags` i `user_achievements`.
  - No es notifica un mateix, ni entre usuaris amb bloqueig.
  - Una reacció canviada no torna a notificar si ja hi havia una notificació de reacció d'aquella persona al post en les últimes 24 h.
- `my_notifications(before, max)` amb l'actor i la cervesa del post; `unread_notifications()`; `mark_notifications_read(ids = null)` (`null` = totes).
- **App:** campana amb el recompte a la pestanya Feed, i pantalla `/notifications` que n'obre cada una (post, perfil o logros) i les marca com a llegides.

### Push (US-1302)

- `push_tokens` (`token`, `user_id`, `platform`, `language`, `updated_at`); `register_push_token(token, platform, language)` i `unregister_push_token(token)`.
- `notification_preferences` (`user_id`, `type`, `push`), amb push actiu per defecte; `set_notification_preference(type, push)` i `my_notification_preferences()`.
- **Edge Function `push-dispatch`:** la crida un _Database Webhook_ en cada `insert` a `notifications`.
  - Comprova un secret compartit.
  - Llegeix els tokens i la preferència del destinatari, escriu el text en el seu idioma (ca/es/en) i l'envia a l'Expo Push Service.
  - Elimina els tokens que Expo diu que ja no existeixen.
  - La lògica és a `_shared/push/`, provada amb `node --test`.
- **App:**
  - `expo-notifications` (dependència nativa nova).
  - "Activa les notificacions" a la pantalla de notificacions: demana el permís i registra el token amb l'idioma de l'app.
  - Preferències per tipus a `/notifications/settings`.
  - Tocar una push obre la pantalla corresponent.

## No objectius

- **Post automàtic al feed en desbloquejar un logro:** cal un tipus de post nou. Ara només hi ha l'avís.
- Correus electrònics.
- Agrupar notificacions ("A i 3 més han reaccionat").

## Decisions meves

1. Sense post automàtic de logro (només l'avís).
2. Logros de prestigi = mètriques comptant només posts 🟢.
3. No es notifiquen les reaccions repetides de la mateixa persona al mateix post en 24 h.
4. Push via Database Webhook i Edge Function. **Cal configurar el webhook i el secret a Supabase (ho has de fer tu).**
5. Criteris com a columnes (`metric` + `threshold` + `prestige`), no un `jsonb` lliure com deia el PLAN: n'hi ha prou per als 31 logros i es pot validar.
6. Completista = totes les cerveses aprovades d'una cervesera que en tingui almenys 5 (perquè una cervesera d'una sola cervesa no el regali).
7. La push d'un logro diu "Has desbloquejat un logro nou" amb la icona; el nom traduït només és a l'app.
8. En tancar la sessió, el dispositiu deixa de rebre les push d'aquell compte (s'esborra el token).
9. L'avís de logro nou surt a qualsevol pantalla (no només després de publicar), perquè també es desbloquegen amb etiquetes, vots i preus.
10. Una sola PR per a les quatre US: les notificacions de logro i la UI comparteixen codi.

## Com es provarà

- **pgTAP:** mètriques, desbloqueig (i que no es repeteixi), prestigi, llista amb progrés i visibilitat; cada disparador de notificació (i que no notifiqui un mateix ni entre bloquejats), marcar com a llegides, preferències i tokens.
- **node:** construcció dels missatges push (idioma, tipus, preferències) i neteja dels tokens no vàlids.
- **Jest:** vitrina, avís de logro nou, campana i pantalla de notificacions, preferències, registre del token.
- **No es pot provar aquí:** l'arribada real de les push (cal un mòbil i el webhook configurat).
