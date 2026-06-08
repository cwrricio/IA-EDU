# Two Agents — micro (Authoring) + macro (cross-Path personalization)

---
Status: accepted
---

ADR-0005 collapsed the system to **one Agent** (Authoring) plus a deterministic Runtime Orchestrator, on the grounds that the runtime had *no non-deterministic work left*. That reasoning still holds for the **runtime path**. But a new capability changes the picture: **cross-Path, per-Learner personalization**.

We now want the system to *preserve the characteristics of each Learner across every Path* — to learn which **Approach** (real-world example, analogy, step-by-step, visual…) makes content "land" for a given Learner, and to carry that knowledge forward so regenerations in the *next* Path are smarter from the start. This is genuinely non-deterministic and did not exist in the ADR-0005 world.

So: **two Agents.**

- **micro Agent** (a.k.a. Authoring Agent): per-Path, per-Learner content *production* — Objectives, Summary, Blocks, and runtime Regeneration. It owns "how to present this Objective" (which Approach to try). No cross-Path memory of its own.
- **macro Agent** (isolated, cross-Learner/cross-Path): owns **Approach Affinity** and the **continuous Educator briefings**. It produces no Block content. It **infers** (LLM, not counting) — from sparse/qualitative/noisy signals — which Approaches work for a Learner, generalizes across themes, and feeds that to the micro Agent's regenerations. It never alters Profile, routing, or the Base Version.

## Considered Options

- **Two Agents, micro + macro (chosen).** Each Agent earns its keep under the litmus test: the micro generates content (non-deterministic); the macro *infers* Approach Affinity from thin evidence and writes NL briefings (non-deterministic). Determinism stays where it belongs (Profile banding, routing, aggregation counts).
- **Keep one Agent (ADR-0005).** Rejected: cross-Path Affinity inference is real non-deterministic work that doesn't fit inside the per-Path Authoring Agent, and bolting cross-Learner state onto it muddies its scope.
- **No macro Agent — keep Affinity in deterministic aggregation.** Rejected for the chosen *inference* model: with sparse early data (help the Learner on the 2nd failure, not the 30th), pass-rate counting gives no reliable signal. Inferring a pattern from few, qualitative signals is exactly the non-deterministic judgment that justifies an Agent. *(Had Affinity been mere pass-rate counting, this option would have won and there would be no macro Agent.)*

## Consequences

- **Revises ADR-0005's "one Agent."** Agno now hosts **two** Agents. ADR-0005's core claim — *the runtime path is deterministic* — survives unchanged; the second Agent lives **outside** the runtime hot path, in cross-Path personalization.
- **Sharpens "Monitoring is not an Agent."** The Dashboard's raw aggregation stays deterministic; the macro Agent is the LLM layer *on top* that synthesizes it. The line moves from "monitoring is never an Agent" to "aggregation is deterministic; cross-Path synthesis and narrative are the macro Agent."
- **New canonical terms:** **Approach** (described on every Regeneration) and **Approach Affinity** (per-Learner, global), explicitly distinct from the **Profile** (per-Path competence band from the Diagnostic).
- **Approach vocabulary is emergent, not a fixed enum.** The micro describes the Approach in free text; the macro **clusters** descriptions into emergent themes for Affinity and reporting. This is deliberately *not* a curated enum — a predefined list would reduce the macro to filling known boxes, contradicting "insights from what the AI perceives." Trade-off accepted: report categories are **unstable early** (re-clustered as data grows) in exchange for discovery. The clustering is itself non-deterministic LLM work, reinforcing the macro's status as an Agent.
- **Preserves ADR-0001/0003:** the macro Agent never overwrites the Profile or pre-modifies the Base Version — it only enriches Regeneration and informs the Educator.
- **The two Agents are coupled at one seam:** macro → (Approach Affinity) → micro. That contract must be explicit so the micro can regenerate without the macro present (degrades to Approach exploration without prior bias).
