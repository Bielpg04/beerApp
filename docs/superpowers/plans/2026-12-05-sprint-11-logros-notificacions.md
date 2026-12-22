# Sprint 11 · Logros i notificacions — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Logros (motor, vitrina i avís) i notificacions (in-app i push).

**Spec:** `docs/superpowers/specs/2026-12-05-sprint-11-logros-notificacions-design.md`

## Global Constraints

- Dependència nativa nova: `expo-notifications` (cal un build nou). Textos a ca/es/en.
- Tot a través de funcions `security definer`; les taules no es llegeixen directament. pgTAP en BD temporal.
- La lògica de l'Edge Function és a `_shared/push/`, provada amb `node --test`.
- Git: una sola PR per a US-1201, US-1202, US-1301 i US-1302 a `feature/us-1201…`.

## Review Focus

1. **Un logro no es desbloqueja dos cops** (disparadors repetits). _Task 1._
2. **No em notifico a mi mateix ni entre bloquejats.** _Task 2._
3. **Reacció canviada** → no torna a notificar en 24 h. _Task 2._
4. **Tipus de push desactivat** → no s'envia. _Tasks 3 i 4._
5. **Token d'un mòbil que canvia de compte** → passa al compte nou; en tancar la sessió s'esborra. _Tasks 3 i 5._

---

## Task 1 (US-1201-T1/T2/T3): `achievements`, `user_achievements`, `achievement_metrics`, `evaluate_achievements` i disparadors; pgTAP `340_achievements`.

## Task 2 (US-1301-T1): `notifications`, `notify`, disparadors i lectures; pgTAP `350_notifications`.

## Task 3 (US-1302-T1/T3): `push_tokens`, `notification_preferences`, `push_targets`; pgTAP `360_push`.

## Task 4 (US-1302-T2): `_shared/push/messages.ts` + `push-dispatch`; `scripts/push/push.test.ts`.

## Task 5 (US-1202-T1/T2, US-1301-T2, US-1302-T1/T3): features `achievements` i `notifications`, campana, rutes, enllaços dels perfils, registre del token.
