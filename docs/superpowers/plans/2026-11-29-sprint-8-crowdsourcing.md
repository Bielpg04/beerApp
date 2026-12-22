# Sprint 8 · Crowdsourcing — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Cartes i preus dels bars omplerts per la gent, filtres del mapa i historial personal.

**Spec:** `docs/superpowers/specs/2026-11-29-sprint-8-crowdsourcing-design.md`

## Global Constraints

- Cap dependència nova. Textos a ca/es/en.
- Escriptures per funcions `security definer`; cap escriptura directa a vots ni preus. Errors `P0001` estables. pgTAP en BD temporal.
- Git: una PR per US. US-801 i US-802 van juntes (vots i preus comparteixen taules i la carta), a `feature/us-801…`; US-802 es tanca amb aquella PR. Ordre: US-801(+802) → US-704 → US-304.

## Review Focus

1. **Una persona vota molts cops el mateix** → compta un cop (l'últim vot). _Task 1._
2. **Carta vella** → sense confirmar en 6 mesos, o més "ja no" que "la tenen", no surt. _Task 1._
3. **Preus absurds o en una moneda inventada** → rebutjats. _Task 1._
4. **Filtre "té la cervesa X" amb un duplicat fusionat** → troba els bars de la bona. _Task 3._
5. **Historial amb un post no publicat al feed** → hi surt. _Task 4._

---

## Fase 0 · `docs/sprint-8-design` (des de `feature/us-206…`): spec, pla, subtasques (`--tasks S8`).

## Fase A · US-801 + US-802 (`feature/us-801…`)

- **Task 1** `venue_beer_votes`, `venue_beer_prices`, `report_venue_beer`, `report_price`, disparador de posts, `venue_menu`, `venue_details.menu`; pgTAP `290_venue_menu`.
- **Task 2** Carta a la fitxa del bar, `/venue/[id]/update` (sí/no, afegir, preu) i targeta "Ajuda a omplir la carta" al detall del post (24 h, es pot amagar).

## Fase B · US-704 (`feature/us-704…`)

- **Task 3** `venues_in_bbox(..., beer_id, serving, friends_only)`; xips "Té la cervesa…", "Tirador", "Hi han begut amics" al mapa; pgTAP `300_map_filters`.

## Fase C · US-304 (`feature/us-304…`)

- **Task 4** `my_history(...)`; `/history` amb mesos, filtres (període, cervesa, bar, amic) i paginació; enllaç al perfil; pgTAP `310_my_history`.
