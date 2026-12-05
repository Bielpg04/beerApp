# Sprint 12 · Compliment i beta — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Que l'app compleixi el que demanen Apple i Google (report, esborrar el compte, privacitat, edat) i estigui a punt per a la beta.

**Spec:** `docs/superpowers/specs/2026-12-05-sprint-12-compliment-beta-design.md`

## Global Constraints

- Dependències natives noves: `expo-sharing` i `@sentry/react-native` (cal un build nou). Textos a ca/es/en.
- Tot a través de funcions `security definer`. pgTAP en BD temporal. Les Edge Functions amb la lògica a `_shared/`, provada amb `node --test`.
- Git: tres PRs encadenades:
  - `feature/us-1401…` (reports);
  - `feature/us-1402…` (compte i dades: US-1402 i US-1403);
  - `feature/us-1404…` (US-1404, US-1501 i US-1502).

## Review Focus

1. **Reportar el que no puc veure** (post privat, bloquejat) → no es pot. _Task 1._
2. **Reportar dos cops el mateix** → un sol report obert, sense error. _Task 1._
3. **Esborrar un usuari amb de tot** → cap clau forana ho impedeix; les cerveses proposades queden. _Task 3._
4. **Les fotos no es poden esborrar** → l'usuari no s'esborra, per poder-ho tornar a provar. _Task 4._
5. **Sense DSN de Sentry** → no s'envia res. _Task 6._

---

## Task 1 (US-1401-T1): `reports`, `report_content`, `open_reports`, `resolve_report`; pgTAP `370_reports`.

## Task 2 (US-1401-T1/T2): feature `moderation` (`ReportButton`, `ReportsScreen`, `ReportsAdminLink`), botons al post, comentaris i perfil, `/admin/reports`.

## Task 3 (US-1403-T2): `export_my_data`; pgTAP `380_account` (amb l'esborrat en cascada).

## Task 4 (US-1402-T1): `_shared/account/delete.ts` + `delete-account`; `scripts/account/account.test.ts`.

## Task 5 (US-1402-T1, US-1403-T1/T2): feature `account` (esborrar i descarregar), `docs/legal/`, enllaços legals a "Sobre l'app".

## Task 6 (US-1403-T3, US-1404-T1, US-1501-T1/T2/T3, US-1502-T1/T2/T3): avís de consum responsable (onboarding i "Sobre l'app"), permisos d'iOS a ca/es/en, `docs/store/listing.md`, plantilla `beta-feedback`, "Envia comentaris", Sentry, `docs/RELEASING.md`.
