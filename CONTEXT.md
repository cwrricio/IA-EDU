# MentorIA

Adaptive microlearning architecture built on Augmented Intelligence (AuI): AI expands the educator's capacity for curation, personalization, and decision-making rather than replacing it. Canonical domain terms are in **English** (code + this glossary); the end-user UI is rendered in **Portuguese** (aliases noted below).

## Language

**Course**:
The top-level container for a discipline/course offering, e.g. "Computer Networks 2025/1". Holds the Learning Paths of that discipline.
_UI (pt)_: Disciplina / Curso
_Avoid_: Menu

**Learning Path**:
A self-contained microlearning journey on one theme within a Course (e.g. "Network Security"). Holds an **ordered sequence of Blocks** (one per Summary topic — reverted to the multi-Block model by **ADR-0010**) and closes with a **Path Recap** (summary of the whole journey) after the **last** Block. The unit a **Class** offers. Authored once and reusable across Classes. *(In the current code this maps to a `course`: one Source → one `course`/Path → many `content_item`/Blocks.)*
_UI (pt)_: Trilha
_Avoid_: Menu, track, trail; "a Path holds one Block" (the ADR-0003 model — reverted by ADR-0010); confusing the domain **Course** (discipline, aggregates many Paths) with the code `course` (= one Path)

**Block**:
**One content unit of a Learning Path — the code `content_item` is a Block (ADR-0010), and a Path has *many* of them** (one per Summary topic). Composed of ordered **internal stages** — *problematização → objetivos → Diagnostic Quiz → conteúdo (paginated) → Block Recap → Evaluative Quiz → Block Summary* — which are **parts of the Block**, not separate Blocks. Each Block has its **own** Diagnostic Quiz and **own** Evaluative Quiz. Targets one or more Objectives. **Internally adaptive**: the **Profile** for *this Block* (set by *this Block's* Diagnostic Quiz) routes the Learner — *Alta habilidade* **skips this Block's content and Evaluative**, landing on the Block's **Block Summary** (post-prova), then advances to the **next** Block; *Regular/Dificuldade* traverse the content; on Evaluative-Quiz failure the content **and** the Evaluative Quiz are regenerated (unbounded — ADR-0007). The Learner is profiled **per Block** (changed since "trocou o conteúdo = novo Diagnostic"), not once per Path.
_UI (pt)_: Bloco
_Avoid_: treating a single stage (e.g. the quiz) as a Block; "one Block per Path" (reverted by ADR-0010); a Block without its own Diagnostic

**Problematização**:
The Block's **opening stage** (before objetivos and the Diagnostic) — a **situação-problema** that frames why the Block matters and hooks the Learner. It is a **fixed motivational frame**: part of the **Base Version** (authored once, Educator-gated), shown to **every** Learner (including *Alta*, before they skip), and **never regenerated nor personalized** — personalization lives in the **content**, not the frame. Ideally it plants a concrete (often real-world) problem that the Block's content resolves and the **Block Summary** (pós-prova) closes, giving the Block a narrative arc; but that arc is authored, not adaptive.
_UI (pt)_: Problematização / Situação-problema
_Avoid_: regenerating or per-Learner-personalizing it (only content/Evaluative regenerate); placing it after the Diagnostic

**Recap**:
A summary slide. **Three kinds** (ADR-0010): **(1) Block Recap** (*resumo pré-prova*) recaps the Block's content and sits **inside the Block, before** its Evaluative Quiz — the reinforcement for the Learner about to be tested; **(2) Block Summary** (*resumo pós-prova*, per Block) sits **after** the Block's Evaluative Quiz — a **simplified** recap of all that Block's content. It is the Block's **exit slide** and the **landing point for an *Alta* Learner** who skipped the content+Evaluative (their only condensed exposure to the Block); from it the Learner advances to the next Block. **(3) Path Recap** (whole-journey) recaps the **entire Learning Path** and sits **after the last Block**, at Path level. Distinct from **Summary** (= Ementa, the syllabus).
_UI (pt)_: Resumo
_Avoid_: conflating with **Summary**/Ementa; conflating the per-Block **Block Summary** (pós-prova) with the per-Block **Block Recap** (pré-prova) or the Path-level **Path Recap**

**Base Version**:
The published, Educator-approved version of a Block — the canonical version every Learner starts from. Created when the Path is published (the Block **Curation Gate**). The Educator may edit it after publication; **edits modify the Base Version in place** (not a new branch or version) and it is the **single live source within its Class lineage** — there is no per-run snapshot. **Copying a Class forks a new, independent Base Version** (see ADR-0006), so edits in one term never reach another term's lineage. Edits take effect immediately for every Learner who reads that lineage's base; content already served (base or regenerated) is not rewritten retroactively, and **future regenerations derive from the edited base**. Distinct from runtime **Regeneration**, which produces *per-Learner* alternative representations on Evaluative-Quiz failure **without** altering the Base Version.
_UI (pt)_: Versão-base

**Class**:
An offering of a **single Learning Path** to a cohort **for a specific term** (e.g. "Redes 2026/1"). Holds the enrolled Learners and all their per-run data (per-(Learner, Block) **Profile** records, **Attempts**, regenerations) — this run data is what a copy/delete zeroes. The Learner's **Approach Affinity** is **not** run data: it is Learner-scoped and durable across Classes (see Approach Affinity). The reusable **Base Version** content is **referenced, not duplicated**. The per-term dimension lives here. Supports lifecycle operations — **copy** (spin up a new term, e.g. "Redes 2026/2", **forking an independent Base Version** of the Path with **no carried-over Learner data** — see ADR-0006), **archive**, **unarchive**, and **delete**.
_UI (pt)_: Turma
_Avoid_: offering, group, cohort; a Class spanning a whole Course or multiple Paths

**Objective**:
A learning objective. AI-suggested from Sources, then adjusted by the Educator.
_UI (pt)_: Objetivo de aprendizagem

**Summary**:
The ordered sequence of topics derived from validated Objectives — the syllabus whose **topics become the Blocks of the Path** (one Block per topic — ADR-0010), each Block then paginating its own content.
_UI (pt)_: Ementa
_Avoid_: syllabus (in code), outline; **Recap**/Resumo (a different concept)

**Source**:
Teaching material uploaded by the Educator (PDF) that the AI analyzes. Input to Objective generation. One Source yields one **Learning Path**.
_UI (pt)_: Material didático / Fonte

**Educator 5.0**:
The professional who curates AI output, adjusts objectives, reviews generated content, monitors the Dashboard, and intervenes pedagogically. Decisions remain with the Educator.
_UI (pt)_: Educador 5.0

**Learner 5.0**:
The student who progresses through Blocks at a personalized pace. **Re-profiled at the entry of *each* Block** by that Block's Diagnostic Quiz (ADR-0010) — not once per Path.
_UI (pt)_: Learner 5.0 / Estudante

**Profile**:
A classification of a Learner *for a single Block* — Alta habilidade (Diagnostic ≥90%) / Regular-Progressivo (60–89%) / Dificuldade (<60%). **Determined solely by that Block's Diagnostic Quiz** via deterministic percentage bands: set when the Learner takes the Block's entry Diagnostic, fixed for the rest of *that Block*, and re-evaluated at the **next Block's** Diagnostic. The **Evaluative Quiz does not reassess it**. Persisted as **one record per (Learner, Block)** at the moment of diagnosis (ADR-0010 — reverted from the per-Path scope of ADR-0001); the Dashboard reads these as the Learner's Profile **timeline across the Path/Course** (e.g. Dificuldade in Block "Firewall", Alta in Block "Criptografia"). Per-Block performance (Evaluative-Quiz **Attempts**, regenerations) is tracked **separately** as performance data, not as new Profiles. **At runtime the Profile drives a *binary* route within its Block**: *Alta* skips this Block's content **and** Evaluative, landing on the Block's **Block Summary**, then advances to the next Block; *Regular* and *Dificuldade* are treated **identically** (traverse the content, regenerate on Evaluative failure). The Regular/Dificuldade split exists **only for the Dashboard**, not for routing.
_UI (pt)_: Perfil
_Avoid_: scoping the Profile per Path (the ADR-0001/0003 model — reverted by ADR-0010); reassessing it from Evaluative-Quiz results; treating Regular and Dificuldade as different runtime routes; *Alta* skipping the whole Path (it skips only its own Block)

**Diagnostic Quiz**:
A stage **at the entry of *each* Block** — taken **once per Block** (ADR-0010: "trocou o conteúdo = novo Diagnostic"). A **multi-question** assessment **sized to *cover enough of the Block's content* to reliably judge aptitude** — **proportional to the Block's Objectives, with ~20–30 questions as the typical ceiling** (a 2-Objective Block needs fewer; a dense one approaches the ceiling). The criterion is **coverage**, not a fixed count. Its **percentage score deterministically maps to the Block's Profile** — *≥90% → Alta habilidade, 60–89% → Regular-Progressivo, <60% → Dificuldade*. This banding is pure arithmetic (no LLM — see the **Agent** litmus test). The **sole determinant of that Block's Profile**: it sets the Profile here, which stays fixed for the Block and is re-evaluated at the next Block's Diagnostic. It does not by itself trigger content regeneration.
_UI (pt)_: Quiz diagnóstico
_Avoid_: a single Path-entry diagnostic (the ADR-0001/0003 model — reverted by ADR-0010); too few questions to band reliably

**Evaluative Quiz**:
The Block's mastery stage, measuring whether *that Block's* Objectives were mastered, sitting after the content + Block Recap and **before the Block Summary**. **Pass line: ≥60%** — a flat, deterministic mastery floor, the **same for Regular and Dificuldade** (the Profile does not adapt the bar). Below 60% is "failure": it triggers **Regeneration** (unbounded — ADR-0007), and the quiz is itself **replaced by a new question set** on the retry. On pass, the Learner reaches the Block's **Block Summary** and advances to the next Block. It does **not** reassess the Profile (only the Diagnostic Quiz does that).
_UI (pt)_: Quiz avaliativo

**Regeneration**:
On Evaluative-Quiz failure (**<60%**), re-working the Block's **content and Evaluative Quiz** so the Learner can retry — trying a different **Approach** for the same Objective(s). **Sanfona (accordion) mechanism — never from scratch:** each Regeneration **seeds from the prior artifact** (the Base Version, or the previous regeneration) and **expands/alters only what the block needs**, preserving structure, pagination, and the parts that were already good, instead of discarding prior work and generating blank. The same incremental principle governs **initial authoring** and Educator edits — Blocks within a Path are grown and adjusted, not rebuilt from zero on every change. **Images at runtime are governed by the *Educator* (ADR-0011 amended — Learners have no key):** an Educator-set policy toggle decides whether regeneration AI-generates images (on the **Educator's** key); OFF (default) reuses/references the Base Version's images and regenerates text/structure only — keeping the unbounded loop cheap. The Learner sets nothing and pays nothing. The Block's other stages (problematização, Diagnostic Quiz) are not regenerated. Happens at runtime, triggered by the deterministic **Runtime Orchestrator**, which calls the **micro Agent** to produce it. No Curation Gate. **Unbounded** (superseded the former bounded model — see ADR-0007): there is **no hard cap** and **no automatic "não dominado" pass-through**. The **only** termination condition is **success** — the Learner passing the Evaluative Quiz (≥60%), at which point they advance to the next content and that Block is never regenerated again. While the Learner keeps failing, the system keeps regenerating, with the goal that *some* representation eventually gets the content across, no matter how many cycles it takes. The Educator is **continuously notified** of poor performance (recurring alerts, not a one-shot threshold) so they may choose to **intervene** — Intervention is the only non-success "brake", and it is **human and optional**, never an automatic halt.
_UI (pt)_: Regeneração
_Avoid_: a hard cap, a regeneration count that auto-passes the Learner, or "não dominado" as a system-decided terminal state

**Intervention**:
A pedagogical action the Educator takes in runtime on a specific Learner, prompted by a Dashboard alert (e.g. a Learner who keeps failing and regenerating). The human escalation path of the otherwise-autonomous runtime — the runtime counterpart of the design-time Curation Gate. With Regeneration now **unbounded** (ADR-0007), Intervention is the **only non-success brake** on a struggling Learner, and it is human and optional. The **notify threshold** retired as a *halt* in ADR-0007 **returns here as an *alert trigger*** (not a stop): crossing a concern signal raises the macro Agent's living briefing that prompts a possible Intervention.
_UI (pt)_: Intervenção

**Attempt**:
The persisted record of **one regeneration cycle** for a Learner on a Block — the substrate the whole adaptive runtime hangs on. Each Attempt captures *(Learner, Block, cycle number, the **Approach** used as free-text description, the macro-assigned **Approach cluster**, the served content, the Evaluative-Quiz score, pass/fail, timestamp)*. **Content storage is a full self-contained snapshot per Attempt** (not a delta): the exact content a Learner saw on cycle 3 is reconstructible 1:1, making audit and the logs/charts trivial — even though the *generation* of that content is **sanfona** (seeded from the prior snapshot). The one exception is **Attempt #0**, the pass-through over the shared **Base Version**, which **references** the Base Version rather than duplicating it (consistent with "content referenced, not duplicated" for a Class); only Attempts #1+ (regenerations) materialize per-Learner snapshots. Because Regeneration is **unbounded** (ADR-0007), a Learner accumulates **many** Attempts per Block until one passes — so Attempt is a **child collection**, never a single overwritten score (the old `user_item_progress.score` model could not represent this). The macro Agent infers **Approach Affinity** from Attempts; the logs/tables/charts aggregate over them.
_UI (pt)_: Tentativa
_Avoid_: collapsing Attempts into one score per (Learner, Block); treating the Base Version pass as not-an-Attempt (the first pass-through is Attempt #0)

**Approach**:
A pedagogical *strategy for presenting the same Objective* — e.g. real-world example, analogy, step-by-step walk-through, visual/diagram, worked problem. **There is no predefined enum.** At generation time the **micro Agent** **describes the Approach it used in free text**; the **macro Agent** then **clusters those descriptions into emergent themes** (LLM, not a lookup) — so the categories the logs/tables/charts use are *discovered from results*, not designed up front, and are **re-clustered as data grows**. **Re-clustering is versioned, never destructive:** the free-text description on each **Attempt** is immutable; each re-cluster produces a new **Clustering Run** (a versioned taxonomy + assignment map), and charts pin to a Run so yesterday's report never silently rewrites itself. The taxonomy's instability thus becomes *observable history* ("4 clusters in March, 7 in June"), not corruption. Accepted trade-off (this conversation): reporting categories are **unstable early** (the same Approach described many ways) in exchange for the ability to surface patterns nobody pre-listed — coherent with Approach Affinity being *inference*, not counting. The **Base Version** is *not* an Approach — it is the canonical Educator-approved starting content; Approaches are the space explored *after* the Base Version fails for a Learner.
_UI (pt)_: Abordagem
_Avoid_: a fixed Approach enum; treating the Base Version as an Approach; leaving a Regeneration's Approach undescribed; expecting stable report columns from day one

**Approach Affinity**:
A per-Learner, **global (spanning every Path)** signal of which **Approaches** make content "land" for that Learner — i.e. which representations correlate with that Learner passing. Owned and updated by the **macro Agent** from Regeneration outcomes, and fed to the **micro Agent** to bias future Regenerations (in the current Path *and* the next ones). **It is a *soft prior*, never a clamp:** it is a *starting bias*, not a single fixed label the micro narrows onto — a broad tag like "real-world" must not cage every regeneration. The micro **diversifies and expands**: on each retry it reads the Learner's prior **Attempts for that Block** and **must not repeat an Approach cluster that already failed there**, sweeping new/expanded representations until one lands. So the loop terminates by *exploration* (each Attempt genuinely different), with Affinity only tilting where exploration starts — this is also the primary cost guard against the unbounded loop (no wasted repeats). **Durability / scope separation (vs ADR-0006):** **Affinity is a *durable Learner property*** — it lives in a **Learner-scoped** store and **survives Class copy/archive/delete**. The **Attempt**s that feed it are **run-scoped (Learner, Block, Class)** and ephemeral — deleting a Class removes its Attempts but **not** the Learner's Affinity, because Affinity is a *running synthesis* the macro maintains, not a re-derivation over still-existing Attempts. This refines ADR-0006: "no carried-over Learner **run** data" — Affinity is not run data, so it is *not* zeroed when a Class is copied or deleted. **This is NOT the Profile.** The Profile is an Alta/Regular/Dificuldade *competence band* per (Learner, Path) set by the Diagnostic Quiz; Approach Affinity is a *representation-preference* per Learner accumulated from runtime performance. The two are orthogonal and must not be conflated.
_UI (pt)_: Afinidade de abordagem
_Avoid_: calling it a "perfil"/Profile; scoping it per-Path (it is per-Learner, cross-Path); letting it change routing

## Agents (Agentic AI)

**Agent**:
An autonomous, LLM-driven component that performs *non-deterministic* work — judgment, content generation, or adaptive decisions — and may call Tools/Skills to do so. The embodiment of AuI: an Agent augments the Educator, never deciding pedagogy unilaterally. **Litmus test**: if the task is fully deterministic (collecting logs, aggregating Dashboard data, plain CRUD), it is NOT an Agent and uses no LLM. LLM calls are reserved for what cannot be computed deterministically.
_UI (pt)_: Agente
_Avoid_: labelling deterministic pipelines or data aggregation as "agents"

**Skill / Tool**:
A discrete capability an Agent can invoke (e.g. analyze a Source, generate a Block). Agents are intended to be few and "fat" (several Skills each), not many thin ones, to reduce orchestration noise.
_UI (pt)_: — (internal)

**micro Agent** (a.k.a. **Authoring Agent**):
One of the system's **two Agents** — the *per-Path, per-Learner* one. Owns content *production*: analyzes Sources, proposes Objectives, derives the Summary, generates Blocks, and **regenerates** them at runtime. It is the single owner of the "generate Block" capability — including regeneration, whose *strategy* (which **Approach** to try for this Objective) is a judgment that lives **inside its regenerate Skill**, not in the deterministic Runtime Orchestrator. During **initial authoring** each output passes a **Curation Gate** (Educator approval) before the next stage; approval publishes the **Base Version**. When invoked for runtime **regeneration**, it produces directly — no gate — and is **fed the Learner's Approach Affinity by the macro Agent** so the regeneration favors Approaches that have worked for that Learner. Its scope is **one Learner inside one Path**; it has no cross-Path memory of its own (that lives in the macro Agent). **Whose key (ADR-0011, amended):** **all** of its work — initial authoring **and** runtime **Regeneration** — runs on the **Educator's** API key. **Learners supply no key and incur no cost.**
_UI (pt)_: — (surfaces to the Educator simply as "a IA")
_Avoid_: calling it "the single Agent" (superseded by ADR-0008); giving it cross-Path/cross-Learner state

**macro Agent**:
The system's *second, isolated* Agent — the **cross-Learner, cross-Path** one. It does not produce Block content. It maintains, **per Learner (global, spanning every Path)**, the **Approach Affinity** — which Approaches make content "land" for that Learner. Crucially this is **LLM inference, not counting**: from *sparse, qualitative, noisy* signals (a Learner who has failed only twice), it **infers a pattern** — "Ana seems to respond to concreteness/real-world framing" — and generalizes it across themes, rather than waiting for a statistically reliable pass-rate. That non-deterministic inference is what makes it an Agent under the litmus test (deterministic pass-rate counting alone would *not* qualify and would belong in the aggregation layer). It feeds this signal to the **micro Agent** when it regenerates, and also produces the **continuous Educator briefings** on poor performance (NL summaries on the Dashboard). **"Continuous" means *always current*, not a ping per failure:** the macro raises **one living alert per struggling Learner** when a *concern signal* is crossed (e.g. N failures on a Block, or a cross-Path pattern) and **updates it in place** ("Ana — stuck in Firewall, 7 attempts, Approaches X/Y already failed") rather than emitting one notification per Attempt — avoiding alert fatigue that would gut the notification's value. A **daily digest** complements it, surfacing Learners who merit a look without crossing the live trigger. **Timing contract (keeps the hot path to one LLM call):** the macro runs **off the hot path** — it refreshes the Learner's cached Approach Affinity **asynchronously after each Attempt** is recorded; when the micro regenerates (the Learner waiting), it only **reads** that cached signal — no synchronous macro inference. A *fresh* synchronous inference is allowed only at latency-tolerant **milestones** (e.g. entering a new Path). The current failure's own Approach is a known fact passed straight to the micro, so the at-most-one-Attempt staleness of the cache is immaterial. This honors ADR-0005's spirit (minimize hot-path LLM): regeneration is one call (the micro), never two. **Whose key (ADR-0011):** the macro runs on the **Educator's** API key — it is analysis *for* the Educator, so the Learner never pays to be monitored. It **never** alters a Learner's Profile, routing, or **Base Version** — it only enriches Regeneration and informs the Educator.
_UI (pt)_: — (internal; surfaces as the Educator's performance insights)
_Avoid_: letting it overwrite the Profile (ADR-0001/0003) or pre-modify the Base Version; conflating its Approach Affinity with the Profile

**Runtime Orchestrator** (deterministic — *not* an Agent):
The component that drives a Learner's run through the Block. **All its work is deterministic, so it uses no LLM**: it bands the Diagnostic score into the **Profile**, routes (*Alta* → Path Recap; else traverse the content), detects Evaluative-Quiz failure (**<60%**), and *calls* the **micro Agent**'s regenerate Skill when a retry is due. With Regeneration now **unbounded** (ADR-0007), it no longer enforces a hard cap or notify threshold — the loop simply continues until the Learner passes; the macro Agent owns the (recurring) Educator notifications. It decides *that* regeneration happens; the micro Agent decides *how* (which Approach), informed by the macro Agent's Approach Affinity. It drives an **explicit, server-side, resumable run state per (Learner, Block)** — the Learner's position through the Block's stages (incl. the regeneration loop) — so a run is resumable across devices and the macro's live briefings can answer "who is stuck where" without heuristics. (This replaces today's CRUD-only progress, which cannot represent position or multiple Attempts.) Collapsed from the former "Runtime Agent" once Profile assignment and the regeneration trigger became fully deterministic (ADR-0003/0004/0005).
_UI (pt)_: — (internal)
_Avoid_: calling it an "Agent" or routing LLM calls through it; reassessing the Profile here (ADR-0003); "Learning Agent" (collides with Learner / Learning Path)

**Curation Gate**:
A mandatory human-approval checkpoint during **initial authoring**. The Authoring Agent halts at each milestone — Objectives, then Summary, then Blocks — and the Educator approves or edits before the next stage runs. At the Block milestone, approval **publishes** the Block as its **Base Version**; the Educator may re-edit that Base Version even after publication. **The "Canva-like" editing is *structured-with-visual-polish* (hybrid), not a free-form canvas:** the Educator edits the text/fields of generated slides within their typed templates and applies limited visual styling (theme, reorder, rich text, **insert image**) — **no arbitrary positioning**. Content therefore stays machine-generable and **regenerable** (the micro Agent targets fields, not free layouts); storage is the decomposed typed slide tables **plus a lightweight `JSONB` style/layout field**, not a per-slide canvas document. **Images (ADR-0011 cost model, amended):** beyond manual upload, the Educator has an **opt-in "generate images" toggle at initial authoring** — ON spends the **Educator's** key to AI-generate Base Version images. A **second Educator policy toggle** governs runtime image generation (also on the Educator's key); Learners have no key and no toggle (see Regeneration). Image bytes live in **object storage (MinIO)**; the DB holds only the **reference + metadata**, and Attempt snapshots reference by URL, never embed bytes. Enforces the centrality-of-the-Educator principle at design time. **Does not apply to runtime regeneration**, where Educator oversight is post-hoc (via the Dashboard and Intervention), not a pre-approval.
_UI (pt)_: — (surfaces as the review/approve step)

> **Two Agents, but monitoring's *aggregation* is still not one (ADR-0008).** The Dashboard's raw aggregation/heatmaps — counting attempts, computing pass rates — remains **deterministic** (no LLM). What *is* an Agent is the **macro Agent** that sits on top: it synthesizes that cross-Path history into **Approach Affinity** and natural-language Educator briefings — genuine non-deterministic judgment. So the rule is sharper now: *aggregation is deterministic; cross-Path synthesis and narrative are the macro Agent.*

## Relationships

- A **Course** (a discipline) aggregates one or more **Learning Paths** — one per uploaded **Source**
- A **Learning Path** is authored from a single **Source**, holds **many Blocks** (one per **Summary** topic), and closes with a **Path Recap** after the last Block
- A **Block**'s internal stages, in order: *problematização → objetivos → Diagnostic Quiz → conteúdo (paginated) → Block Recap → Evaluative Quiz → Block Summary*; each Block has its **own** Diagnostic and Evaluative
- A **Block** targets one or more **Objectives**; the **Summary**'s topics become the **Blocks** (each Block paginates its own content)
- A **Class** offers a **single Learning Path** (for one term) to many **Learners**; Path content is referenced/reused while Learner data is per-Class — a new term is a **copied Class**, not a duplicated Path
- A **Learner** is assigned a **Profile** per **Block** (ADR-0010), set solely by that Block's entry **Diagnostic Quiz**, persisted as one record per (Learner, Block)
- **Profile routing (binary, per Block)**: *Alta* skips **this Block's** content **and** Evaluative Quiz → lands on the Block's **Block Summary** → advances to the **next Block**; *Regular* and *Dificuldade* follow the **same** route — both traverse the content and regenerate on Evaluative-Quiz failure. The Regular/Dificuldade distinction has **no routing effect**; it survives only as a **Dashboard/monitoring** signal
- On Evaluative-Quiz failure, the Block's **content and Evaluative Quiz** undergo **Regeneration** — **unbounded** (ADR-0007), terminating only on success (≥60%), via the **sanfona** mechanism (seed from prior artifact, expand/alter, never from scratch)
- Every **Regeneration** is tagged with the **Approach** it used; the **macro Agent** correlates Approach → outcome into a per-Learner, cross-Path **Approach Affinity**
- The **micro Agent** (Authoring Agent) produces **Objectives**, **Summary**, **Blocks**, and **Regenerations** from **Sources** — initial authoring gated by Educator curation; regeneration ungated but **informed by the macro Agent's Approach Affinity**
- The **macro Agent** (isolated, cross-Learner/cross-Path) owns **Approach Affinity** and the **continuous Educator briefings**; it never touches Profile, routing, or the **Base Version**
- The **Runtime Orchestrator** (deterministic, no LLM) bands the **Profile**, routes, and detects failure — calling the **micro Agent** to regenerate; it no longer enforces regeneration bounds (there are none)
- **Monitoring aggregation** (Dashboard counts/heatmaps) is deterministic — not an Agent; the **macro Agent** is the LLM-driven layer that synthesizes it into Affinity and briefings

## Example dialogue

> **Dev:** "When a professor teaches the same content to two classes, do we copy the Learning Path?"
> **Domain expert:** "No — the Path is authored once. Each **Class** just offers the same Path to different **Learners**. That's the reusability principle."
> **Dev:** "And the three tracks in the architecture diagram — are those three Paths?"
> **Domain expert:** "No. Those illustrate the adaptive routing *inside* a **Block** by **Profile**. A Path holds **many** Blocks (one per topic), and the Profile is decided **per Block** at that Block's entry **Diagnostic Quiz** — re-evaluated at the next Block. The **Evaluative Quiz** doesn't change it; an *Alta* Learner skips only *that* Block (to its Block Summary), not the whole Path."

## Flagged ambiguities

- "Menu" was used in the vision/diagram to mean both the discipline-level container and a path — resolved: the container is a **Course**; "Menu" is retired.
- "Trilha" and "Menu" were used interchangeably in the vision — resolved: canonical is **Learning Path**.
- Per-class variation was first described as distinct Paths — resolved: it is a **Class** (offering reusable content), not a duplicated Path.
- Profile-based "paths" (Alta/Média/Baixa) are NOT separate Paths — resolved: profiling routes the Learner through Blocks within one Path.
- **Diagnostic placement / Profile scope (history: vision → ADR-0001/0003 → ADR-0010)** — the original vision put a Diagnostic at the start of *every Block* and re-profiled per Block. ADR-0001/0003 moved it to **once per Path**. **Now reverted by ADR-0010** back to **per Block** ("trocou o conteúdo = novo Diagnostic"): each Block has its own Diagnostic and its own Profile. The team has explicitly chosen the per-Block granularity the original vision had.
- **Block redefined twice (ADR-0003 → ADR-0010)** — ADR-0003 made a Path hold **exactly one Block**. **Reverted by ADR-0010**: a Path holds **many Blocks**, and the code's `content_item` **is** a Block (each with its own Diagnostic/conteúdo/Block Recap/Evaluative/Block Summary). The once-rejected "many Blocks per Path, one per Summary topic" is now the accepted model.
- **Profile *is* re-evaluated — per Block (ADR-0010)** — earlier the Profile was fixed within the Path and changed only at the next Path. **Now**: it is set by each Block's Diagnostic and re-evaluated at the next Block. Still **not** reassessed by the Evaluative Quiz. Persisted as one record per (Learner, Block).
- **Three Recaps (ADR-0010)** — a per-Block **Block Recap** (pré-prova), a per-Block **Block Summary** (pós-prova, simplified — the Block's exit and *Alta*'s landing), and a Path-level **Path Recap** (whole-journey, after the last Block). Distinct from **Summary**/Ementa.
- **Alta skips its Block (not the Path)** — an *Alta* Learner skips **that Block's** content *and* Evaluative, landing on the Block's **Block Summary**, then advances to the next Block. The Block's entry Diagnostic is the only mastery signal for Alta on that Block.
- **Diagnostic question count — code diverges** — the glossary requires the Diagnostic to be **sized by coverage (~20–30 typical ceiling, proportional to Objectives)**; the current code (`generate_slides`, slide 3) hard-codes **5 questions**. The code is **wrong** relative to the domain and must change. (The Evaluative is glossary ≥60% over its own set; code slide 10 = 10 questions, which is fine.)
