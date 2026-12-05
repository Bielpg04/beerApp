# Sprint 9 · Verificació — disseny

- **Data:** 2026-12-05
- **US:** US-901 (nivells de verificació), US-902 (evidència per format)
- **Estat:** decidit per mi (em vas demanar que fes tots els sprints seguits); decisions a "Decisions meves".

## Intenció

Que cada post digui, calculat al servidor, **si la cervesa s'ha begut de debò**: 🟢 verificada, 🟡 parcial o ⚪ no verificada. És la gràcia de l'app (PLAN.md §5): els logros de prestigi i els rànquings entre amics (S11) només comptaran les 🟢.

## Regles (de PLAN.md §5, concretades)

- 🟢 **Verificada**, si es compleix tot:
  - foto feta **amb la càmera de l'app** (testimoni de captura vàlid);
  - el post es publica com a molt 30 minuts després de la foto, i no és retroactiu;
  - si hi ha bar, la posició de la foto és a ≤ 150 m del bar;
  - evidència del format: ampolla o llauna → codi de barres escanejat que és d'aquella cervesa (o d'un duplicat fusionat); tirador → foto feta en mode "tirador" (amb la guia a la càmera).
- 🟡 **Parcial:** foto feta amb la càmera de l'app, però falta algun dels altres requisits.
- ⚪ **No verificada:** foto de galeria, sense foto, o registre retroactiu.

## Disseny

### Dades

- **`capture_tokens`** (`id` uuid, `user_id`, `mode` `tap` | `barcode`, `created_at`, `used_at`). `start_capture(mode)` → `uuid`: l'app el demana en obrir la càmera. Màxim 30 per usuari i hora. Sense lectura ni escriptura directes.
- `create_post(..., capture_token = null, scanned_barcode = null, lat = null, lng = null)`:
  - Consumeix el testimoni: ha de ser meu, no usat i de fa ≤ 30 minuts; si no, s'ignora (no és un error).
  - Calcula `verification_level` i desa `verification` (jsonb amb què s'ha complert: `in_app`, `fresh`, `near_venue`, `format_evidence`, i `distance_m` si n'hi ha) per poder-ho explicar a l'app.
  - **No es desa la posició**, només la distància al bar.
- `post_photos.taken_in_app` (boolean, que només fixa el servidor).
- `update_post`: la data d'un post 🟢 continua bloquejada (regla de l'S3); si se'n canvia el format d'un 🟢 o 🟡, baixa a ⚪ (l'evidència era d'un altre format).
- `counts_for_prestige(level)` → `level = 'verified'` (els logros de l'S11 la faran servir).

### App

- **Fes una foto:**
  1. Si encara no has triat el format, la càmera el pregunta primer: Tirador / Ampolla / Llauna.
  2. `CaptureScreen` (expo-camera) amb una guia segons el format:
     - **tirador:** marc i "Enquadra el tirador i el got";
     - **ampolla o llauna:** primer escaneja el codi de barres, després la foto.
  3. Demana el testimoni en obrir la càmera i la posició (si està permesa) en fer la foto.
- L'esborrany guarda el testimoni, el codi escanejat i la posició de la foto, i `publishPost` els envia.
- **Insígnia** 🟢🟡⚪ a `PostCard` i al detall. Tocar-la obre un full amb l'explicació: què s'ha complert i què ha faltat.

## No objectius

- **US-903 (fase 2):** reconèixer la imatge i l'etiqueta, o la confirmació social.
- **Atestació del dispositiu** (App Attest, Play Integrity). El testimoni de captura evita la galeria i el reaprofitament de fotos, **però no un client modificat**. Ho anoto com a límit conegut.
- Reverificar posts antics: es queden ⚪.

## Decisions meves

1. Testimoni de captura d'un sol ús, vàlid 30 minuts, i la frescor es mesura des de la foto.
2. Tirador = foto en mode tirador; no es valida el contingut de la imatge (això és US-903).
3. La posició de la foto no es desa; només la distància al bar.
4. La data d'un 🟢 continua bloquejada (com a l'S3); canviar-ne el format el baixa a ⚪.
5. Sense foto o amb una foto de galeria → ⚪, encara que es tingui el codi de barres.

## Com es provarà

- **pgTAP:** cada combinació (🟢 tirador, 🟢 ampolla, 🟡 sense codi, 🟡 codi equivocat, 🟡 lluny del bar, ⚪ galeria, ⚪ retroactiu, testimoni reutilitzat o caducat o d'un altre), edició que baixa el nivell, `counts_for_prestige`.
- **Jest:** pantalla de càmera (mode, escaneig i després foto, guia), esborrany i publicació amb el testimoni, insígnia i explicació.
- **No es pot provar aquí:** la càmera real.
