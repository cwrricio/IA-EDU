# Profile is scoped per Learning Path, not per Block

---
Status: superseded by ADR-0010 (Profile is now per Block, not per Path; reassessment mechanism was revised earlier by ADR-0003)
---

> **Amendment (ADR-0003):** the "reassessable via accumulated Evaluative-Quiz results" mechanism below is **superseded**. A Learning Path now holds a single Block, so there is nothing to accumulate across; the Profile is set **solely by the Diagnostic Quiz** and re-evaluated only at the next Path's Diagnostic. The core decision here — one Diagnostic per Path, no per-Block re-diagnosis — still stands.

The original vision document (VISAO_GERAL.md §4.1 and "Categorização dos Estudantes") placed a Diagnostic Quiz at the start of **every Block** and re-profiled the Learner on each one. We deliberately changed this: the **Diagnostic Quiz runs once per Learning Path** (at entry) and initializes a **Path-scoped Profile** (Alta habilidade / Regular-Progressivo / Dificuldade). The Profile is *reassessable* — accumulated **Evaluative Quiz** results across Blocks can promote or demote it — but there is **no per-Block re-diagnosis**.

## Considered Options

- **Per-Block re-profiling (vision-faithful).** A Diagnostic Quiz opening every Block. Richest adaptation and matches the published architecture/SBIE paper, but imposes heavy quiz fatigue on the Learner and conflates diagnosis (prior knowledge) with mastery measurement (which the per-Block Evaluative Quiz already covers).
- **Per-Path Profile, reassessable (chosen).** One entry diagnostic; intra-Path adaptation comes from the per-Block Evaluative Quiz plus Regeneration, with the Profile nudged by accumulated performance. Far less quiz fatigue; clean separation of *diagnosis* (once) from *mastery* (per Block).

## Consequences

- **This contradicts the published vision and the SBIE paper.** A reader comparing code to those documents will notice the divergence — this ADR is the reason. Update the paper or note the deviation if it is submitted.
- The data model stores the Profile against the (Learner, Learning Path) pair, not (Learner, Block).
- Profile-reassessment logic depends on Evaluative Quiz history; there is no separate per-Block diagnostic signal to fall back on.
