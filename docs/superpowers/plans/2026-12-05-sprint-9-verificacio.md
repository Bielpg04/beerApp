# Sprint 9 · Verificació — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Nivell de verificació 🟢🟡⚪ calculat al servidor, amb càmera pròpia guiada per format i insígnia explicada.

**Spec:** `docs/superpowers/specs/2026-12-05-sprint-9-verificacio-design.md`

## Global Constraints

- Cap dependència nova (expo-camera i expo-location ja hi són). Textos a ca/es/en.
- El nivell el calcula `create_post`; el client només aporta proves (testimoni, codi, posició). Errors `P0001` estables. pgTAP en BD temporal.
- Git: una sola PR per a US-901 i US-902 (comparteixen el càlcul i la càmera) a `feature/us-901…`; US-902 es tanca amb aquella PR.

## Review Focus

1. **Testimoni reutilitzat, caducat o d'un altre** → no compta (reutilitzat = error explícit). _Task 1._
2. **Codi de barres d'una altra cervesa** → 🟡 i l'explicació diu què ha fallat. _Task 1._
3. **Foto de galeria després d'una captura** → es perd la prova. _Task 2._
4. **Denegar la ubicació en fer la foto en un bar** → 🟡 (lluny/desconegut), no error. _Task 1/2._
5. **Canviar el format d'un 🟢** → baixa a ⚪. _Task 1._

---

## Task 1 (US-901-T1/T2/T3, US-902-T2/T3): `capture_tokens`, `start_capture`, `create_post` amb verificació, `update_post`, `counts_for_prestige`; pgTAP `320_verification`.

## Task 2 (US-901-T4, US-902-T1): `CaptureScreen` (format, escàner, guia, foto, posició), esborrany amb la prova, publicar-la, insígnia a la targeta i al detall amb l'explicació.
