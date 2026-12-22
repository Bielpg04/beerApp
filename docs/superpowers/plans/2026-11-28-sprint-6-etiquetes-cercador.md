# Sprint 6 · Etiquetes + cercador — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Etiquetar amics als posts i gestionar-ho, cercador unificat de persones i cerveses, i afegir cerveses que no són al catàleg.

**Spec:** `docs/superpowers/specs/2026-11-28-sprint-6-etiquetes-cercador-design.md`

## Global Constraints

- Cap dependència nova. Textos a ca/es/en.
- Escriptures per funcions `security definer`; errors `P0001` estables; sense sessió `42501`. pgTAP en BD temporal.
- Rutes composen features: `posts` no importa `social` (el selector d'amics el passa la ruta); `search` pot importar `beers` i `social`.
- Git: `task/…` → _squash_ a `feature/…`; US → `main` obertes. Ordre: US-601 → US-602 → US-203 → US-1001.

## Review Focus

1. **Etiquetar algú que deixa de ser amic abans de publicar** (esborrany vell) → `invalid_tag`, missatge i l'esborrany queda. _Task 1/2._
2. **Un etiquetat que bloqueja l'autor** → deixa de sortir a les etiquetes que veu l'autor i viceversa. _Task 1._
3. **"Jo també hi era" amb un esborrany a mitges** → demana confirmació abans de substituir-lo. _Task 6._
4. **Cerca amb errors** ("estrela dam", "bial") → troba la cervesa i la persona. _Task 10._
5. **Codi de barres ja existent en crear una cervesa** → `barcode_taken` i suggereix obrir la que ja hi és. _Task 7._

---

## Fase 0 · `docs/sprint-6-design` (des de `feature/us-205…`): spec, pla, subtasques (`--tasks S6`).

## Fase A · US-601

- **Task 1 (T1)** `post_tags`, `create_post(..., tagged_user_ids)`, `post_tags_of`, `get_feed.tagged`. pgTAP `190_post_tags`.
- **Task 2 (T2)** Selector d'amics al pas de detalls (`FriendPicker` a `social`, esborrany `tagged`, publicar envia els ids; error `invalid_tag` → missatge).
- **Task 3 (T3)** "amb Bea i Carles" a `PostCard` i al detall.

## Fase B · US-602

- **Task 4 (T1)** `my_tagged_posts` + "On m'han etiquetat" al perfil (safata; la notificació va a l'S11).
- **Task 5 (T2)** `remove_my_tag` + botó al detall.
- **Task 6 (T3)** "Jo també hi era": esborrany nou amb data i persones (confirmació si n'hi ha un a mitges).

## Fase C · US-203

- **Task 7 (T1)** `create_beer` + `possible_duplicates` + `/beer/new` amb suggeriments; enllaços des del flux de post, l'escàner i la cerca. pgTAP `200_user_beers`.
- **Task 8 (T2)** "Pendent de revisió" a la fitxa i als resultats (visible només per a qui la crea).
- **Task 9 (T3)** `app_admins`, `am_i_admin`, `pending_beers`, `review_beer` + `/admin/beers`.

## Fase D · US-1001

- **Task 10 (T1)** `search(q, kind, max)` amb trigram. pgTAP `210_search`.
- **Task 11 (T2)** Pestanya Cerca amb pestanyes i resultats.
- **Task 12 (T3)** Cerques recents (AsyncStorage).
- **Task 13 (T4)** Accions directes: afegir amic i obrir cervesa.

## Final

Web local amb dos usuaris; revisió; PRs de les US a `main`.
