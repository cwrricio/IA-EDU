# One Agent (Authoring) + a deterministic Runtime Orchestrator

---
Status: accepted
---

ADR-0002 assumed **two Agents** — Authoring and Runtime — on Agno. The determinism we since committed to dissolved the second one:

- **Profile assignment is deterministic** — a percentage-band on the Diagnostic score (ADR-0003: ≥90% / 60–89% / <60%), pure arithmetic.
- **Profile is never reassessed** within a Path (ADR-0003), so there is no accumulated-results judgment to make.
- **Routing is a deterministic predicate** (`Profile == Alta` skips; else traverse — ADR-0004).
- **The regeneration trigger is deterministic** — Evaluative score <60% and under the hard cap.

That leaves the runtime with **no non-deterministic work** except *producing* the regenerated content — which the **Authoring Agent already owns**. By our own litmus test ("if the task is fully deterministic… it is NOT an Agent and uses no LLM"), the Runtime Agent no longer qualifies.

So: **one Agent** — the **Authoring Agent** (LLM-driven: analyze Sources, propose Objectives, derive Summary, generate/regenerate Blocks) — and a **deterministic Runtime Orchestrator** (no LLM) that bands the Profile, routes, detects Evaluative failure, enforces the Regeneration bounds, and *calls* the Authoring Agent's regenerate Skill when a retry is due.

## Considered Options

- **One Agent + deterministic Orchestrator (chosen).** Honors the litmus test, removes an LLM from the hot runtime path (cheaper, faster, predictable), and keeps the single generative judgment — *how* to regenerate — where generation already lives (the Authoring Agent's regenerate Skill).
- **Keep two Agents (ADR-0002 as written).** A Runtime Agent that "decides the regeneration strategy" via LLM. Rejected: that decision is part of generation, not a separate runtime judgment; an LLM there would route deterministic work (banding, routing, cap-checking) through a model in violation of the litmus test.

## Consequences

- **Revises ADR-0002's "two Agents."** Agno now hosts a single Agent; the runtime is plain orchestration code.
- **The regenerate-strategy judgment moves *inside* the Authoring Agent's regenerate Skill** — the Orchestrator decides *that* and *when to stop*, the Agent decides *how*.
- **Cleaner AuI story:** the only autonomous, LLM-driven actor is the one that augments the Educator's authoring; runtime adaptation is deterministic and auditable.
- The "Runtime Agent" term is retired from the glossary in favor of **Runtime Orchestrator** (explicitly *not* an Agent), sitting alongside the existing "Monitoring is not an Agent" note.
