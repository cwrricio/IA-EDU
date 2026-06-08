# MentorIA

Adaptive microlearning architecture built on Augmented Intelligence (AuI): AI expands the educator's capacity for curation, personalization, and decision-making rather than replacing it. Canonical domain terms are in **English** (code + this glossary); the end-user UI is rendered in **Portuguese** (aliases noted below).

## Language

**Course**:
The top-level container for a discipline/course offering, e.g. "Computer Networks 2025/1". Holds the Learning Paths of that discipline.
_UI (pt)_: Disciplina / Curso
_Avoid_: Menu

**Learning Path**:
A self-contained microlearning journey on one theme within a Course (e.g. "Network Security"). Holds a **single Block** (1:1) and closes with a **Path Recap** (post-quiz summary of the whole journey). The unit a **Profile** is scoped to and a **Class** offers. Authored once and reusable across Classes.
_UI (pt)_: Trilha
_Avoid_: Menu, track, trail; "ordered sequence of Blocks" (superseded — a Path holds one Block, see ADR-0003)

**Block**:
The microlearning content unit of a Learning Path (one Block per Path). Composed of ordered **internal stages** — *problematização → objetivos → Diagnostic Quiz → conteúdo (paginated) → Block Recap → Evaluative Quiz* — which are **parts of the Block**, not separate Blocks and not decorative frames. Targets one or more Objectives (the **Summary**'s topics become the content pages). **Internally adaptive**: the **Profile** (set by the Block's Diagnostic Quiz) routes the Learner through these stages — *Alta habilidade* skips the content and jumps to the **Path Recap**; *Regular/Dificuldade* traverse the content; on Evaluative-Quiz failure the content **and** the Evaluative Quiz are regenerated.
_UI (pt)_: Bloco
_Avoid_: treating a single stage (e.g. the quiz) as a Block, or the Block as a member of a Path sequence

**Recap**:
A summary slide. Two kinds: **Block Recap** (*resumo pré-prova*) recaps the Block's content and sits **inside the Block, before** the Evaluative Quiz; **Path Recap** (*resumo pós-prova*) recaps the **whole Learning Path** and sits **after** the Block/quiz, at Path level. Distinct from **Summary** (= Ementa, the syllabus).
_UI (pt)_: Resumo
_Avoid_: conflating with **Summary**/Ementa

**Base Version**:
The published, Educator-approved version of a Block — the canonical version every Learner starts from. Created when the Path is published (the Block **Curation Gate**). The Educator may edit it after publication; **edits modify the Base Version in place** (not a new branch or version) and it is the **single live source within its Class lineage** — there is no per-run snapshot. **Copying a Class forks a new, independent Base Version** (see ADR-0006), so edits in one term never reach another term's lineage. Edits take effect immediately for every Learner who reads that lineage's base; content already served (base or regenerated) is not rewritten retroactively, and **future regenerations derive from the edited base**. Distinct from runtime **Regeneration**, which produces *per-Learner* alternative representations on Evaluative-Quiz failure **without** altering the Base Version.
_UI (pt)_: Versão-base

**Class**:
An offering of a **single Learning Path** to a cohort **for a specific term** (e.g. "Redes 2026/1"). Holds the enrolled Learners and all their per-run data (Profile records, Evaluative-Quiz attempts, regenerations); the reusable **Base Version** content is **referenced, not duplicated**. The per-term dimension lives here. Supports lifecycle operations — **copy** (spin up a new term, e.g. "Redes 2026/2", **forking an independent Base Version** of the Path with **no carried-over Learner data** — see ADR-0006), **archive**, **unarchive**, and **delete**.
_UI (pt)_: Turma
_Avoid_: offering, group, cohort; a Class spanning a whole Course or multiple Paths

**Objective**:
A learning objective. AI-suggested from Sources, then adjusted by the Educator.
_UI (pt)_: Objetivo de aprendizagem

**Summary**:
The ordered sequence of topics derived from validated Objectives — the syllabus whose topics become the content pages of the Block.
_UI (pt)_: Ementa
_Avoid_: syllabus (in code), outline; **Recap**/Resumo (a different concept)

**Source**:
Teaching material uploaded by the Educator (PDF) that the AI analyzes. Input to Objective generation. One Source yields one **Learning Path**.
_UI (pt)_: Material didático / Fonte

**Educator 5.0**:
The professional who curates AI output, adjusts objectives, reviews generated content, monitors the Dashboard, and intervenes pedagogically. Decisions remain with the Educator.
_UI (pt)_: Educador 5.0

**Learner 5.0**:
The student who progresses through Blocks at a personalized pace. Profiled once at Learning Path entry, then reassessed from Evaluative Quiz results.
_UI (pt)_: Learner 5.0 / Estudante

**Profile**:
A classification of a Learner *for a Learning Path* — Alta habilidade (Diagnostic ≥90%) / Regular-Progressivo (60–89%) / Dificuldade (<60%). **Determined solely by the Diagnostic Quiz** via deterministic percentage bands: set when the Learner takes a Path's entry Diagnostic, fixed for the rest of that Path, and re-evaluated only at the **next** Diagnostic Quiz (i.e. on entering the next Path). The **Evaluative Quiz does not reassess it**. Persisted as **one record per (Learner, Learning Path)** at the moment of diagnosis; the Dashboard reads these as the Learner's Profile **timeline across the Course** (e.g. Dificuldade in Firewall, Regular in Criptografia). Per-Block performance (Evaluative-Quiz attempts, regenerations) is tracked **separately** as performance data, not as new Profiles. Scoped to the Path, not the Block. **At runtime the Profile drives a *binary* route**: *Alta* skips to the Path Recap; *Regular* and *Dificuldade* are treated **identically** (traverse the content, regenerate on Evaluative failure). The Regular/Dificuldade split exists **only for the Dashboard**, not for routing.
_UI (pt)_: Perfil
_Avoid_: reassessing the Profile from Evaluative-Quiz results (earlier ADR-0001 model — revised by ADR-0003); per-Block re-diagnosis; treating Regular and Dificuldade as different runtime routes

**Diagnostic Quiz**:
A stage **inside the Block** — and since a Path holds one Block, taken **once per Learning Path, at entry**. A **multi-question** assessment (~20–30 questions) whose **percentage score deterministically maps to the Profile** — *≥90% → Alta habilidade, 60–89% → Regular-Progressivo, <60% → Dificuldade*. This banding is pure arithmetic (no LLM — see the **Agent** litmus test). The **sole determinant of the Profile**: it sets the Profile here, which stays fixed for the Path and is re-evaluated only at the next Path's Diagnostic. It does not by itself trigger content regeneration.
_UI (pt)_: Quiz diagnóstico
_Avoid_: a separate diagnostic per Summary topic (the rejected Y2 model — see ADR-0001, ADR-0003); too few questions to band reliably

**Evaluative Quiz**:
The final stage of the Block, measuring whether the Block's Objectives were mastered. **Pass line: ≥60% (6/10)** — a flat, deterministic mastery floor, the **same for Regular and Dificuldade** (the Profile no longer adapts the bar). Below 60% is "failure": it triggers **Regeneration**, and the quiz is itself **replaced by a new question set** on the retry. It does **not** reassess the Profile (only the Diagnostic Quiz does that).
_UI (pt)_: Quiz avaliativo

**Regeneration**:
On Evaluative-Quiz failure, re-producing the Block's **content and Evaluative Quiz** with a *new representation* of the same Objective(s) — different examples, approach, or pagination, plus a new question set — so the Learner can retry. The Block's other stages (problematização, Diagnostic Quiz) are not regenerated. Happens at runtime, triggered by the deterministic **Runtime Orchestrator**, which calls the **Authoring Agent** to produce the new representation. No Curation Gate. **Bounded** (per Learner, per Block, counting regeneration cycles): at the *notify threshold* (**4 regenerations**) the Educator is alerted for possible **Intervention** *without halting the Learner*; at the *hard cap* (**5 regenerations**) auto-regeneration stops and the Learner is **passed through to the Path Recap flagged "não dominado"** — never blocked or dead-ended — with the Educator alert persisting on the Dashboard for follow-up.
_UI (pt)_: Regeneração

**Intervention**:
A pedagogical action the Educator takes in runtime on a specific Learner, prompted by a Dashboard alert (e.g. a Learner approaching the regeneration cap). The human escalation path of the otherwise-autonomous runtime — the runtime counterpart of the design-time Curation Gate.
_UI (pt)_: Intervenção

## Agents (Agentic AI)

**Agent**:
An autonomous, LLM-driven component that performs *non-deterministic* work — judgment, content generation, or adaptive decisions — and may call Tools/Skills to do so. The embodiment of AuI: an Agent augments the Educator, never deciding pedagogy unilaterally. **Litmus test**: if the task is fully deterministic (collecting logs, aggregating Dashboard data, plain CRUD), it is NOT an Agent and uses no LLM. LLM calls are reserved for what cannot be computed deterministically.
_UI (pt)_: Agente
_Avoid_: labelling deterministic pipelines or data aggregation as "agents"

**Skill / Tool**:
A discrete capability an Agent can invoke (e.g. analyze a Source, generate a Block). Agents are intended to be few and "fat" (several Skills each), not many thin ones, to reduce orchestration noise.
_UI (pt)_: — (internal)

**Authoring Agent**:
The system's **single Agent** (the only LLM-driven component). Owns content *production*: analyzes Sources, proposes Objectives, derives the Summary, and generates Blocks. It is the single owner of the "generate Block" capability — including regeneration, whose *strategy* (the new representation of the same Objective) is a judgment that lives **inside its regenerate Skill**, not in the deterministic Runtime Orchestrator. During **initial authoring** each output passes a **Curation Gate** (Educator approval) before the next stage. When invoked for runtime **regeneration**, it produces directly — no gate — because that happens live during the Learner's run.
_UI (pt)_: — (surfaces to the Educator simply as "a IA")

**Runtime Orchestrator** (deterministic — *not* an Agent):
The component that drives a Learner's run through the Block. **All its work is deterministic, so it uses no LLM**: it bands the Diagnostic score into the **Profile**, routes (*Alta* → Path Recap; else traverse the content), detects Evaluative-Quiz failure (**<60%**), enforces the **Regeneration** bounds (notify threshold, hard cap), and *calls* the **Authoring Agent**'s regenerate Skill when a retry is due. It decides *that* regeneration happens and *when to stop*; the Authoring Agent decides *how* (the new representation) and produces it. Collapsed from the former "Runtime Agent" once Profile assignment and the regeneration trigger became fully deterministic (ADR-0003/0004/0005).
_UI (pt)_: — (internal)
_Avoid_: calling it an "Agent" or routing LLM calls through it; reassessing the Profile here (ADR-0003); "Learning Agent" (collides with Learner / Learning Path)

**Curation Gate**:
A mandatory human-approval checkpoint during **initial authoring**. The Authoring Agent halts at each milestone — Objectives, then Summary, then Blocks — and the Educator approves or edits before the next stage runs. At the Block milestone, approval **publishes** the Block as its **Base Version** (Canva-like slide editing happens here); the Educator may re-edit that Base Version even after publication. Enforces the centrality-of-the-Educator principle at design time. **Does not apply to runtime regeneration**, where Educator oversight is post-hoc (via the Dashboard and Intervention), not a pre-approval.
_UI (pt)_: — (surfaces as the review/approve step)

> **Monitoring is not an Agent.** The Dashboard and pattern/heatmap views are deterministic aggregation over recorded Learner performance. They surface data to the Educator; they do not make autonomous decisions, so no "Monitoring Agent" exists.

## Relationships

- A **Course** (a discipline) aggregates one or more **Learning Paths** — one per uploaded **Source**
- A **Learning Path** is authored from a single **Source**, holds a single **Block**, and closes with a **Path Recap**
- A **Block**'s internal stages, in order: *problematização → objetivos → Diagnostic Quiz → conteúdo (paginated) → Block Recap → Evaluative Quiz*
- A **Block** targets one or more **Objectives**; the **Summary**'s topics become the Block's content pages
- A **Class** offers a **single Learning Path** (for one term) to many **Learners**; Path content is referenced/reused while Learner data is per-Class — a new term is a **copied Class**, not a duplicated Path
- A **Learner** is assigned a **Profile** per **Learning Path**, set solely by the entry **Diagnostic Quiz** and persisted per attempt
- **Profile routing (binary at runtime)**: *Alta* skips the content **and** the Evaluative Quiz → straight to **Path Recap**; *Regular* and *Dificuldade* follow the **same** route — identical starting point, both traverse the content, and both regenerate on Evaluative-Quiz failure. The Regular/Dificuldade distinction has **no routing effect**; it survives only as a **Dashboard/monitoring** signal
- On Evaluative-Quiz failure, the Block's **content and Evaluative Quiz** undergo **Regeneration**
- The **Authoring Agent** produces **Objectives**, **Summary**, and **Blocks** from **Sources**, all gated by Educator curation
- The **Runtime Orchestrator** (deterministic, no LLM) bands the **Profile**, routes, detects failure, and enforces the **Regeneration** bounds — calling the **Authoring Agent** to produce the regenerated Block
- **Monitoring** (Dashboard) is deterministic aggregation over recorded performance — not an Agent

## Example dialogue

> **Dev:** "When a professor teaches the same content to two classes, do we copy the Learning Path?"
> **Domain expert:** "No — the Path is authored once. Each **Class** just offers the same Path to different **Learners**. That's the reusability principle."
> **Dev:** "And the three tracks in the architecture diagram — are those three Paths?"
> **Domain expert:** "No. Those illustrate the adaptive routing *inside* the Block by **Profile** — and a Path holds just one Block. The Profile is decided once at Path entry by the **Diagnostic Quiz** and stays fixed until the next Path's Diagnostic; the **Evaluative Quiz** doesn't change it."

## Flagged ambiguities

- "Menu" was used in the vision/diagram to mean both the discipline-level container and a path — resolved: the container is a **Course**; "Menu" is retired.
- "Trilha" and "Menu" were used interchangeably in the vision — resolved: canonical is **Learning Path**.
- Per-class variation was first described as distinct Paths — resolved: it is a **Class** (offering reusable content), not a duplicated Path.
- Profile-based "paths" (Alta/Média/Baixa) are NOT separate Paths — resolved: profiling routes the Learner through Blocks within one Path.
- **Diagnostic placement / Profile scope** — the vision (§4.1 and "Categorização") put a Diagnostic Quiz at the start of *every Block* and re-profiled the Learner per Block. **Deliberately changed**: the Diagnostic Quiz is now once per **Learning Path** (entry) — no per-Block re-diagnosis. This is a conscious divergence from the original vision document.
- **Block redefined (Y1, ADR-0003)** — the earlier glossary made a Learning Path "an ordered sequence of Blocks" with the Block as the adaptive unit. **Superseded**: a Path holds **exactly one Block**; the Block is the content unit whose stages (problematização, objetivos, Diagnostic Quiz, conteúdo, Block Recap, Evaluative Quiz) are *internal parts*, not separate Blocks. The rejected alternative (Y2) was many Blocks per Path, one per Summary topic — rejected because it would reintroduce per-topic diagnostics against ADR-0001.
- **Profile no longer reassessed via Evaluative Quiz (ADR-0003)** — ADR-0001 said the Profile was reassessable from accumulated Evaluative-Quiz results. **Revised**: the Profile is set *solely* by the Diagnostic Quiz, fixed within the Path, and only changes at the next Path's Diagnostic. Profile status is persisted per attempt.
- **Two Recaps** — the vision had a single pre-quiz resumo (slide 9). **Now two**: a **Block Recap** (pré-prova, inside the Block) and a **Path Recap** (pós-prova, whole-journey). Distinct from **Summary**/Ementa.
- **Alta skips the Evaluative Quiz** — the vision (§Categorização) gave the Alta-habilidade Learner an "Evaluative Quiz with advanced challenges." **Diverges**: Alta now skips the content *and* the Evaluative Quiz entirely, going straight to the Path Recap; the entry Diagnostic is the only mastery signal for Alta.
