# Three Profiles, but binary routing at runtime

---
Status: accepted (rescoped by ADR-0010 — binary routing is now decided per Block; Alta's skip target is the Block Summary, not the Path Recap)
---

The Profile has three values (Alta habilidade / Regular-Progressivo / Dificuldade), set solely by the Diagnostic Quiz via deterministic percentage bands (≥90% / 60–89% / <60% — see [ADR-0003](0003-learning-path-single-block.md)). But **at runtime those three values drive only two journeys**:

- **Alta (≥90%)** — skips the content **and** the Evaluative Quiz, going straight to the **Path Recap**.
- **Regular *or* Dificuldade (<90%)** — the **same** route: identical starting point, traverse the content, take the Evaluative Quiz, and on failure (**<60%, i.e. <6/10**) regenerate the content + Evaluative Quiz (bounded).

The **Regular/Dificuldade distinction has no routing effect**. It is retained **only as a Dashboard/monitoring signal** — the Profile timeline across the Course (e.g. Dificuldade in Firewall, Regular in Criptografia) that lets the Educator see *where* a Learner struggled, even though both labels traversed the same path.

## Considered Options

- **Binary routing, three labels for monitoring (chosen).** One branch point: Alta skips, everyone else traverses-and-may-regenerate. Simplest runtime; the regeneration loop already covers the "needs more help" case for whoever fails, so Dificuldade needs no separate scaffolding. The third label still earns its keep as audit/Dashboard data.
- **Differentiated routing (vision-faithful).** Give Dificuldade extra scaffolding or a gentler path than Regular (closer to the original vision's per-profile flows). Richer adaptation, but it duplicates routing logic and partially re-does what Regeneration already provides — and there was no concrete pedagogical rule for *how* Dificuldade's path should differ.
- **Two Profiles only (Alta / not-Alta).** Drop Dificuldade entirely since it routes like Regular. Rejected: it discards the monitoring signal that tells the Educator who entered below the 60% floor.

## Consequences

- **Runtime routing keys off a single predicate** (`Profile == Alta`), not a three-way switch. Regeneration eligibility is "failed the Evaluative Quiz," independent of whether the Learner is Regular or Dificuldade.
- **The Profile is still persisted as a three-value label** per (Learner, Learning Path) for the Dashboard — the runtime collapse to two behaviors does **not** collapse the stored data.
- **Diverges from the vision** (VISAO_GERAL "Categorização"), which sketched distinct per-profile flows including a differentiated Dificuldade experience. Here Dificuldade and Regular are runtime-identical; the difference is observational, not behavioral.
- If a real pedagogical rule for differentiating Dificuldade ever emerges, this is the decision to revisit — the data already distinguishes the two, so only the routing branch would change.
