# Learning Path holds a single Block; Profile set by the Diagnostic Quiz only

---
Status: superseded by ADR-0010 (a Path now holds many Blocks; the code's content_item is a Block; Diagnostic/Profile are per Block)
---

We resolved the core domain structure that the earlier glossary left contradictory.

- A **Learning Path holds exactly one Block** (1:1), *not* "an ordered sequence of Blocks" (the earlier model). The Block is the microlearning content unit; its **stages** — *problematização → objetivos → Diagnostic Quiz → conteúdo (paginated) → Block Recap → Evaluative Quiz* — are **internal parts of the Block**, not separate Blocks and not decorative frames. The **Summary** (Ementa) topics become the content pages inside that single Block.
- A Path **closes with a Path Recap** (post-quiz summary of the whole journey), distinct from the in-Block **Block Recap** (pre-quiz).
- The **Profile is determined solely by the Diagnostic Quiz**: set at Path entry, fixed for the Path, re-evaluated only at the next Path's Diagnostic. The **Evaluative Quiz no longer reassesses it**. Profile status is **persisted per attempt** for the Dashboard audit trail.
- The **Alta-habilidade** Learner skips the content **and** the Evaluative Quiz, going straight to the Path Recap.

## Considered Options

- **Y1 — one Block per Path (chosen).** The deck the prototype generates is one Path-of-one-Block. Keeps a single Diagnostic per Path, so **ADR-0001 stays intact**; the adaptive routing (skip / traverse / regenerate) plays out within the one Block.
- **Y2 — many Blocks per Path, one per Summary topic.** Richer structure, but each Block would carry its own Diagnostic Quiz, **reintroducing the per-topic diagnostics that ADR-0001 deliberately retired**. Rejected.

## Consequences

- **Revises ADR-0001's reassessment mechanism.** ADR-0001 had the Profile reassessable from accumulated Evaluative-Quiz results; with one Block per Path there is nothing to accumulate across, and we chose to make the Diagnostic Quiz the sole determinant. The "reassess across Blocks" idea is dormant unless multi-Block Paths are ever introduced.
- **Diverges further from VISAO_GERAL / the SBIE paper:** (1) the Alta Learner gets *no* Evaluative Quiz (the vision gave Alta an "Evaluative Quiz with advanced challenges"); (2) there are now *two* Recaps (Block + Path) instead of the single pre-quiz resumo.
- **Code is behind the model.** `generate_slides` (`api/services/llm_service.py`) still emits one resumo (slide 9) *before* the Evaluative Quiz (slide 10) and no Path Recap; it has no Profile, routing, or Regeneration. The data model has no Block/Path/Class/Profile entities. This ADR records the target; the prototype implements an earlier, simpler shape.
- Persisting Profile status per attempt requires a (Learner, Learning Path, attempt) record, feeding the Dashboard.
