# Unbounded Regeneration — success is the only terminal state

---
Status: accepted
---

The earlier model (CONTEXT.md, pre-this-ADR) made **Regeneration bounded**: a *notify threshold* at 4 cycles and a *hard cap* at 5, after which auto-regeneration stopped and the Learner was passed through to the Path Recap flagged **"não dominado"**. The bounds existed to control cost and to guarantee the Learner was never dead-ended.

We are **removing the cap entirely**. The product goal is that *some* representation eventually gets the content across to the Learner, no matter how many cycles it takes — so the system never gives up on its own.

- On Evaluative-Quiz failure (**<60%**) the Block regenerates.
- The **only** termination condition is **success** — passing the Evaluative Quiz (≥60%), after which the Learner advances and that Block is never regenerated again.
- There is **no hard cap** and **no system-decided "não dominado"** terminal state.
- The Educator is **continuously notified** of poor performance (recurring alerts, owned by the macro Agent) and may **intervene** — Intervention is the only non-success brake, and it is human and optional.

## Considered Options

- **Unbounded, success-only termination (chosen).** Matches the pedagogical intent ("until the student understands"). The Learner is never blocked or labelled a failure by the machine; the human Educator remains the only actor who can decide to step in.
- **Keep the bounded model (notify 4 / hard cap 5).** Rejected: the cap forces a "não dominado" outcome the new vision explicitly disowns — the system declaring defeat contradicts "gerar uma versão que o aluno consiga entender independente de quantas vezes precise."
- **Higher cap.** Rejected as an arbitrary middle ground that still hard-stops a Learner who simply needs one more try.

## Consequences

- **Revises the "Bounded" Regeneration definition** in CONTEXT.md. The notify threshold/hard cap are retired.
- **The Runtime Orchestrator no longer enforces regeneration bounds** — it just loops until success. Continuous Educator notification moves to the **macro Agent**.
- **Cost and runaway risk become real and must be managed elsewhere** — caching Approaches already tried, the **sanfona** mechanism (reuse prior artifact instead of full regeneration), and the macro Agent's **Approach Affinity** converging faster on what works for the Learner. These mitigate cost without a hard stop.
- **Intervention is now load-bearing** as the sole non-success brake, raising the importance of the continuous Educator briefings.
