# Block = content unit; many Blocks per Path; Diagnostic & Profile per Block

---
Status: accepted
Supersedes: ADR-0003 (single Block per Path); reverts the per-Path Diagnostic/Profile of ADR-0001; rescopes ADR-0004 (binary routing) to per-Block
---

ADR-0003 made a Learning Path hold **exactly one Block**, and ADR-0001 scoped the **Diagnostic Quiz and Profile once per Path** (entry), deliberately rejecting the original vision's per-Block diagnostics. The running code never matched this: `generate_content` emits **3–5 `content_item`s per course**, and `generate_slides` gives **each one its own `quiz_diagnostico` and `quiz_avaliativo`** — i.e. the code implements the rejected per-topic-Block model.

We are **reverting to that model deliberately**, because per-content diagnosis is what we actually want: *"trocou o conteúdo = novo quiz diagnóstico."* Finer granularity adapts per topic instead of profiling a whole Path from one entry quiz.

- The code's **`content_item` is a Block**; a **Path holds many Blocks** (one per Summary topic).
- Each Block has its **own Diagnostic Quiz** (entry) and **own Evaluative Quiz**.
- **Profile is per (Learner, Block)** — set by that Block's Diagnostic, re-evaluated at the next Block. Still **not** reassessed by the Evaluative Quiz.
- **Routing is per Block** (ADR-0004 rescoped): *Alta* skips **that Block's** content + Evaluative, lands on the Block's **Block Summary** (a new post-prova simplified recap), then advances to the next Block. The Path Recap closes the journey after the **last** Block.

## Considered Options

- **Block = content unit, per-Block Diagnostic/Profile (chosen).** Matches the code and the requested granularity. Each topic is independently diagnosed, routed, and (if failed) regenerated — adaptation happens at the grain the Educator authored content at.
- **Keep ADR-0001/0003 (one Block, one Path-entry Diagnostic).** Rejected: contradicts the explicit "diagnostic per content" requirement and would force rewriting the generation pipeline *away* from what it already produces.
- **Transitional mapping (first content_item's diagnostic = the Path diagnostic, ignore the rest).** Rejected: throws away the per-topic diagnostic signal we explicitly want, and bakes the schema↔domain mismatch into the new adaptive layer.

## Consequences

- **Reverts ADR-0001 and supersedes ADR-0003.** The "single Block per Path" and "one Diagnostic/Profile per Path" decisions are withdrawn; the multi-Block, per-Block-Profile model is canonical. CONTEXT.md updated throughout (Learning Path, Block, Recap, Profile, Diagnostic Quiz, Evaluative Quiz, Summary, Learner, Relationships, Example dialogue, Flagged ambiguities).
- **Rescopes ADR-0004.** Binary routing (*Alta* skips; else traverse) is unchanged in spirit but now decided **per Block**, with *Alta*'s skip target being the **Block Summary**, not the Path Recap.
- **New stage: Block Summary** (post-prova, per Block) — a simplified recap that is the Block's exit and the *Alta* Learner's landing point. Adds a third Recap kind alongside Block Recap (pré-prova) and Path Recap (whole-journey).
- **Resolves ADR-0009's "deliberate seam."** Anchoring **Attempt** on `content_item` is no longer a compromise — `content_item` *is* the Block, so the anchor is correct, not a placeholder awaiting a `block_id`.
- **The deferred Course→Path/Block migration shrinks.** What remains is mostly renaming (`course`→Learning Path) and adding the missing **Class** and per-(Learner, Block) **Profile** tables — not restructuring Block granularity.
- **Cost/latency rises proportionally:** N Blocks now means N Diagnostics and N independent regeneration loops per Path. The unbounded-regeneration cost guards (ADR-0007: diversification, Affinity, sanfona) now matter per Block × N.
