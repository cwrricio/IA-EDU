# Adaptive layer beside the unmigrated schema; Attempt as its central entity

---
Status: accepted
---

The relational schema (`mentoria.sql`) is **far behind the domain model** in CONTEXT.md. It knows `courses → content_items → slides` and a flat `user_course_progress` / `user_item_progress`; it has **no** Learning Path, Block, Class, Profile, and — critically — `user_item_progress` holds **one `score` per (user, content_item)**. That model **cannot represent multiple attempts or any regeneration history**, which is exactly the substrate the two-Agent adaptive runtime (ADR-0007, ADR-0008) needs.

Two ways forward:

1. Migrate the whole schema to the glossary (Course→Path/Block/Class/Profile) and anchor the new adaptive entities on `block_id`.
2. Build a **new adaptive layer** (Attempt, Approach cluster, Approach Affinity) **beside** the existing schema, referencing `content_item` for now, and treat the Course→Path/Block vocabulary migration as a separate epic.

We choose **(2)**, with the new tables designed so their `content_item` reference can later be re-pointed to `block_id` with minimal churn. The **Attempt** entity is the center of this layer: every failure→regenerate cycle writes one Attempt row; everything (the unbounded loop, the macro's Affinity inference, the logs/charts) hangs off it.

## Considered Options

- **Parallel adaptive layer on `content_item`, Attempt-centric (chosen).** Decouples shipping the two Agents from a large, risky vocabulary migration. The new tables use clean keys and a single FK seam (`content_item_id`) that a later migration re-points.
- **Full schema migration first (Course→Path/Block/Class/Profile), anchor on `block_id`.** Correct end-state, but couples the adaptive runtime to a big-bang migration of live data — too much risk/scope on the critical path. Deferred to its own epic.
- **Extend `user_item_progress` in place (add attempt columns).** Rejected: it overwrites/duplicates the single-score row, the worst of both worlds — it neither preserves history cleanly nor aligns with the glossary, and it entangles legacy progress with new adaptive data.

## Consequences

- **New canonical term `Attempt`** added to CONTEXT.md as the persisted record of one regeneration cycle — a child collection per (Learner, Block), never a single overwritten score.
- **One deliberate seam:** the adaptive tables FK to `content_item_id` today; a future migration epic re-points them to `block_id`. Keep that FK isolated so the swap is mechanical.
- **The Course→Path/Block/Class/Profile migration remains owed** — this ADR does not pay it down, it sequences around it. The schema↔glossary mismatch is now explicit, not silent.
- **Reporting/logs read the Attempt table**, not `user_item_progress`; the legacy progress tables keep serving the existing (non-adaptive) flow until migration.
