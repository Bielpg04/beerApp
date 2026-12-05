# Sprint 10 · Stats — pla d'implementació

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Estadístiques personals (bàsiques, % del catàleg i avançades) per a mi i per als perfils que puc veure.

**Spec:** `docs/superpowers/specs/2026-12-05-sprint-10-stats-design.md`

## Global Constraints

- Cap dependència nova (gràfics amb vistes). Textos a ca/es/en.
- Consultes `security definer` que només compten el que el visitant pot veure. pgTAP en BD temporal.
- Git: una sola PR per a US-1101, US-1102 i US-1103 (mateixa consulta i pantalla) a `feature/us-1101…`; les altres US es tanquen amb aquella PR.

## Review Focus

1. **Perfil privat d'algú que no és amic** → cap stat. _Task 1._
2. **Post sense volum** → compta 330 ml. _Task 1._
3. **Cervesa sense cervesera** → compta la marca. _Task 1._
4. **Zona horària** → les ratxes i el calendari segueixen el dia local. _Task 1._
5. **Cervesa fusionada** → al % del catàleg compta la final. _Task 1._

---

## Task 1 (US-1101-T1, US-1102-T1, US-1103-T1): `get_user_stats`, `catalog_progress`, `catalog_group_beers`; pgTAP `330_stats`.

## Task 2 (US-1101-T2, US-1102-T2, US-1103-T2/T3): `StatsScreen`, `GroupBeersScreen`, heatmap, barres, mapa personal, enllaços des dels perfils.
