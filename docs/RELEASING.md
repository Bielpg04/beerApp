# Builds i publicació (EAS)

## Entorns actuals

| Entorn EAS           | Projecte Supabase | Ref                    | URL                                      |
| -------------------- | ----------------- | ---------------------- | ---------------------------------------- |
| development, preview | `beerapp-dev`     | `txznwvkrpiuqgbzskpdw` | https://txznwvkrpiuqgbzskpdw.supabase.co |
| production           | `beerapp-prod`    | `jvikptbacskqebxkblxx` | https://jvikptbacskqebxkblxx.supabase.co |

- Projecte Expo: [`@bili04/beerapp`](https://expo.dev/accounts/bili04/projects/beerapp)
- Regió Supabase: `eu-west-1` (Irlanda), pla Free
- Les variables `EXPO_PUBLIC_SUPABASE_URL` i `EXPO_PUBLIC_SUPABASE_KEY` (publishable) ja estan creades a cada entorn d'EAS.
- Aplicar migracions al núvol (primer a dev, després a prod):
  ```bash
  supabase db push --remote=txznwvkrpiuqgbzskpdw   # dev
  supabase db push --remote=jvikptbacskqebxkblxx   # prod
  ```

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
  supabase functions deploy push-dispatch --project-ref <ref>
  supabase secrets set PUSH_WEBHOOK_SECRET=<secret> --project-ref <ref>
  ```
  Després, _Database Webhooks_: taula `notifications`, event `INSERT`, Edge Function `push-dispatch`, capçalera `x-push-secret: <secret>`.

### Esborrar el compte (S12)

```bash
supabase functions deploy delete-account --project-ref <ref>
```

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
