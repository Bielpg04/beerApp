# Builds i publicació (EAS)

## Entorns actuals

| Entorn EAS           | Projecte Supabase | Ref                    | URL                                      |
| -------------------- | ----------------- | ---------------------- | ---------------------------------------- |
| development, preview | `beerapp-dev`     | `txznwvkrpiuqgbzskpdw` | https://txznwvkrpiuqgbzskpdw.supabase.co |
| production           | `beerapp-prod`    | `jvikptbacskqebxkblxx` | https://jvikptbacskqebxkblxx.supabase.co |

- Projecte Expo: [`@bili04/beerapp`](https://expo.dev/accounts/bili04/projects/beerapp)
- Regió Supabase: `eu-west-1` (Irlanda), pla Free
- Les variables `EXPO_PUBLIC_SUPABASE_URL` i `EXPO_PUBLIC_SUPABASE_KEY` (publishable) ja estan creades a cada entorn d'EAS.

## Posar el núvol al dia

El que hi ha al repositori no arriba sol als projectes de Supabase. Cal fer-ho **abans de la primera build** i cada vegada que canviïn `supabase/migrations`, `supabase/config.toml` o `supabase/functions`. Primer a dev i després a prod, canviant el `--remote`:

```bash
supabase db push --remote=txznwvkrpiuqgbzskpdw
supabase config diff --remote=txznwvkrpiuqgbzskpdw
supabase config push --remote=txznwvkrpiuqgbzskpdw
supabase functions deploy --remote=txznwvkrpiuqgbzskpdw
```

- **Migracions abans que configuració.** `config push` activa la confirmació del correu, i la migració `clear_unproven_password` és la que evita que algú reservi amb una contrasenya el correu d'una altra persona.
- **Sense `config push`, no es pot entrar a l'app:** el projecte envia codis de 8 dígits i l'app en demana 6, amb els correus per defecte en anglès.
- **Primer l'SMTP.** Al pla gratuït, els projectes nous [no poden canviar les plantilles de correu](https://supabase.com/docs/guides/auth/auth-email-templates) sense un SMTP propi: `config push` falla sencer amb `entitlement_required`, i mentrestant s'envia el correu per defecte de Supabase, pensat per entrar amb un enllaç, i no el nostre amb el codi.
- **Estat (27 de desembre de 2026), igual a dev i a prod:** hi ha totes les migracions, les 4 funcions i la configuració d'entrada, excepte les plantilles de correu. Quan hi hagi SMTP, només cal repetir `config push`.

### Correu (SMTP), imprescindible

El correu de Supabase només arriba als membres de l'organització i envia [2 missatges per hora](https://supabase.com/docs/guides/auth/auth-smtp). Amb qualsevol altra adreça, el registre falla. Cal un servei de correu (Resend, Brevo, Postmark, Amazon SES…) amb un domini verificat:

1. Dashboard → Authentication → Emails → SMTP Settings: servidor, usuari, contrasenya i remitent.
2. Authentication → Rate Limits: puja el límit de correus per hora. Posa el mateix valor a `email_sent` de `supabase/config.toml`; si no, el pròxim `config push` el torna a 2.
3. Desactiva el seguiment d'enllaços (_link tracking_) del servei.

## Compte de demostració

Serveix per a la revisió d'Apple i de Google (els revisors no poden llegir el codi del correu) i per a les captures. Crea `review@beerapp.example` amb quatre amics, registres, comentaris i assoliments. Si es torna a executar, només substitueix aquests cinc usuaris.

```bash
DEMO_API_URL=<url> DEMO_SECRET_KEY=<clau secreta> DEMO_DB_URL=<connexió> DEMO_PASSWORD=<contrasenya> node scripts/demo/seed.ts
```

- S'entra amb "Tinc una contrasenya", a la pantalla d'inici.
- `DEMO_LANGUAGE` (`ca`, `es`, `en`) tria l'idioma dels textos, i `DEMO_LAT` i `DEMO_LNG`, la zona dels bars.
- Necessita el catàleg importat. Els bars surten dels que ja s'han carregat a la zona: obre-hi el mapa de l'app abans.

## Configuració inicial (un sol cop, ja feta)

1. Crear un compte a [expo.dev](https://expo.dev) i iniciar sessió:
   ```bash
   cd app && npx eas-cli@latest login
   ```
2. Vincular el projecte (afegeix `extra.eas.projectId` i `updates.url` a `app.json`):
   ```bash
   npx eas-cli@latest init
   npx eas-cli@latest update:configure
   ```
3. Variables per entorn (les claus són **públiques**: URL i _publishable key_ de Supabase):
   ```bash
   npx eas-cli@latest env:create --environment development --name EXPO_PUBLIC_SUPABASE_URL --value <url-dev> --visibility plaintext
   npx eas-cli@latest env:create --environment development --name EXPO_PUBLIC_SUPABASE_KEY --value <publishable-dev> --visibility plaintext
   # repetir per a preview i production (production → projecte Supabase prod)
   ```
4. Token per a GitHub Actions: crear-lo a expo.dev → _Access tokens_ i desar-lo com a secret `EXPO_TOKEN` al repo.

## Perfils (`app/eas.json`)

| Perfil               | Ús                                                                   | Canal OTA     | Entorn      |
| -------------------- | -------------------------------------------------------------------- | ------------- | ----------- |
| `development`        | Dev client al simulador d'iOS / APK Android                          | `development` | development |
| `development-device` | Dev client en un iPhone real (cal registrar-lo: `eas device:create`) | `development` | development |
| `preview`            | Proves internes (TestFlight intern / APK)                            | `preview`     | preview     |
| `production`         | Stores; el número de build s'incrementa sol                          | `production`  | production  |

```bash
npx eas-cli@latest build --profile development --platform ios
```

## Identificador de l'app

`com.bielpg04.beerapp` (iOS `bundleIdentifier` i Android `package`). **Provisional**: es pot canviar fins a la primera build pujada a una store; després és permanent.

## Releases

- **Versió nativa nova**: tag `vX.Y.Z` a `main` → el workflow `Release` fa build de producció i l'envia a les stores.
- **Només canvis de JS/assets**: EAS Update al canal `production` (el `runtimeVersion` per _fingerprint_ evita enviar JS incompatible amb una build antiga).

## Manteniment del pla gratuït de Supabase

Workflow `Maintenance` (`.github/workflows/maintenance.yml`):

- **Keep-alive diari** als projectes dev i prod (el pla gratuït es pausa després de 7 dies sense activitat).
- **Backup setmanal** de producció (rols + esquema + dades), **xifrat amb GPG** perquè els artifacts d'un repo públic els pot descarregar qualsevol usuari de GitHub. Es guarden 90 dies.

Secrets necessaris: `SUPABASE_DB_URL_DEV`, `SUPABASE_DB_URL_PROD` (cadena de connexió del _session pooler_) i `BACKUP_PASSPHRASE`.

Restaurar un backup:

```bash
gpg --decrypt backup-AAAA-MM-DD.tar.gpg > backup.tar && tar -xf backup.tar
psql "$DB_URL" -f backup/roles.sql -f backup/schema.sql -f backup/data.sql
```

## Beta tancada (US-1502)

### TestFlight (iOS)

1. Compte d'Apple Developer i l'app creada a App Store Connect (bundle `com.bielpg04.beerapp`).
2. Build i enviament:
   ```bash
   cd app && npx eas-cli@latest build --profile production --platform ios
   npx eas-cli@latest submit --platform ios --latest
   ```
3. A App Store Connect → TestFlight: crea un grup intern o extern i afegeix-hi els amics pel correu. Els grups externs passen una revisió curta d'Apple.

### Google Play Internal Testing (Android)

1. Compte de Google Play Console i l'app creada (paquet de `app.json`).
2. Build i enviament a la pista interna:
   ```bash
   cd app && npx eas-cli@latest build --profile production --platform android
   npx eas-cli@latest submit --platform android --latest --track internal
   ```
   La primera vegada, l'AAB s'ha de pujar a mà a la consola.
3. Testing → Internal testing: afegeix els correus dels amics i comparteix l'enllaç d'opt-in.

### Push (S11)

- **iOS:** clau APNs a EAS (`npx eas-cli@latest credentials`).
- **Android:** projecte de Firebase amb el `google-services.json` (`expo.android.googleServicesFile`) i la clau FCM v1 a EAS.
- **A cada projecte de Supabase:**
  ```bash
  supabase secrets set PUSH_WEBHOOK_SECRET=<secret> --remote=<ref>
  ```
  Després, _Database Webhooks_: taula `notifications`, event `INSERT`, Edge Function `push-dispatch`, capçalera `x-push-secret: <secret>`.

### Sentry (errors)

1. Crea un projecte React Native a sentry.io (pla gratuït).
2. Desa el DSN com a variable pública a cada entorn d'EAS:
   ```bash
   npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SENTRY_DSN --value <dsn> --visibility plaintext
   ```
   Sense DSN, l'app no envia res. En desenvolupament tampoc.
3. **Source maps (opcional):** afegeix el plugin `@sentry/react-native/expo` a `app.json` i `SENTRY_AUTH_TOKEN` com a secret a EAS.

### Feedback

- Els testers obren una issue des de "Sobre l'app → Envia comentaris". Fan servir la plantilla `5-beta-feedback.yml`, amb l'etiqueta `beta-feedback`.
- Revisa-les amb:
  ```bash
  gh issue list --label beta-feedback
  ```

### Pàgines legals

Settings → Pages → _Deploy from a branch_ → `main` / `/docs`. Publica `docs/legal/privacy.md` i `terms.md` a `https://bielpg04.github.io/beerApp/legal/…`.
