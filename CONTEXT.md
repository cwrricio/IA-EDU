# MentorIA

Adaptive microlearning architecture built on Augmented Intelligence (AuI): AI expands the educator's capacity for curation, personalization, and decision-making rather than replacing it. Canonical domain terms are in **English** (code + this glossary); the end-user UI is rendered in **Portuguese** (aliases noted below).

## Language

**Course**:
The top-level container for a discipline/course offering, e.g. "Computer Networks 2025/1". Holds the Learning Paths of that discipline.
_UI (pt)_: Disciplina / Curso
_Avoid_: Menu

**Learning Path**:
A thematic, ordered sequence of Blocks within a Course (e.g. "Network Security"). Authored once and reusable across Classes.
_UI (pt)_: Trilha
_Avoid_: Menu, track, trail

**Block**:
A self-contained microlearning unit targeting one or more Objectives. Internally adaptive: routes the Learner by performance profile at runtime (adaptation happens *inside* a Block, not by choosing among Paths).
_UI (pt)_: Bloco

**Class**:
A group of Learners to whom a Course/Path is offered. Links reusable content to specific people; the per-class dimension lives here, NOT as duplicated Paths.
_UI (pt)_: Turma
_Avoid_: offering, group, cohort

**Objective**:
A learning objective. AI-suggested from Sources, then adjusted by the Educator.
_UI (pt)_: Objetivo de aprendizagem

**Summary**:
The ordered sequence of topics derived from validated Objectives — the syllabus that becomes a Learning Path.
_UI (pt)_: Ementa
_Avoid_: syllabus (in code), outline

**Source**:
Teaching material uploaded by the Educator (PDF) that the AI analyzes. Input to Objective generation.
_UI (pt)_: Material didático / Fonte

**Educator 5.0**:
The professional who curates AI output, adjusts objectives, reviews generated content, monitors the Dashboard, and intervenes pedagogically. Decisions remain with the Educator.
_UI (pt)_: Educador 5.0

**Learner 5.0**:
The student who progresses through Blocks at a personalized pace. Profiled once at Learning Path entry, then reassessed from Evaluative Quiz results.
_UI (pt)_: Learner 5.0 / Estudante

**Profile**:
A classification of a Learner *for a Learning Path* — Alta habilidade / Regular-Progressivo / Dificuldade. Initialized by the Path's entry **Diagnostic Quiz**, then **reassessable**: accumulated **Evaluative Quiz** performance across Blocks can promote or demote it. There is *no* per-Block re-diagnosis. Scoped to the Path, not the Block.
_UI (pt)_: Perfil
_Avoid_: treating Profile as per-Block or re-diagnosed each Block (earlier model — see Flagged ambiguities)

**Diagnostic Quiz**:
A short quiz taken **once per Learning Path, at entry**, that initializes the Learner's Profile. It does not by itself trigger content regeneration.
_UI (pt)_: Quiz diagnóstico
_Avoid_: placing one at the start of every Block (earlier model)

**Evaluative Quiz**:
A quiz at the **end of each Block** measuring whether the Block's Objectives were mastered. Two roles: (1) on failure, it triggers **Regeneration** of that Block; (2) its accumulated results feed Profile reassessment across the Path.
_UI (pt)_: Quiz avaliativo

**Regeneration**:
Re-producing a failed Block with a *new representation* of the same Objective(s) — different examples, approach, or pagination — so the Learner can retry. Happens at runtime, decided by the Runtime Agent (which delegates production to the Authoring Agent). No Curation Gate. **Bounded**: a *notify threshold* alerts the Educator for possible Intervention (without halting the Learner); a higher *hard cap* stops further regeneration.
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
The Agent of the authoring phase. Owns content *production*: analyzes Sources, proposes Objectives, derives the Summary, and generates Blocks. It is the single owner of the "generate Block" capability — including regeneration. During **initial authoring** each output passes a **Curation Gate** (Educator approval) before the next stage. When invoked for runtime **regeneration**, it produces directly — no gate — because that happens live during the Learner's run.
_UI (pt)_: — (surfaces to the Educator simply as "a IA")

**Runtime Agent**:
The Agent that acts *while a Learner runs through a Block*. Owns adaptive *decisions*: assigns the Profile from the Path's entry Diagnostic Quiz and reassesses it from accumulated Evaluative Quiz results, adapts content delivery, and on Evaluative-Quiz failure decides *whether* to regenerate and *with what strategy* (new representation of the same Objective). It does not generate content itself — it delegates production to the Authoring Agent.
_UI (pt)_: — (internal)
_Avoid_: "Learning Agent" (collides with Learner / Learning Path)

**Curation Gate**:
A mandatory human-approval checkpoint during **initial authoring**. The Authoring Agent halts at each milestone — Objectives, then Summary, then Blocks — and the Educator approves or edits before the next stage runs. Enforces the centrality-of-the-Educator principle at design time. **Does not apply to runtime regeneration**, where Educator oversight is post-hoc (via the Dashboard and Intervention), not a pre-approval.
_UI (pt)_: — (surfaces as the review/approve step)

> **Monitoring is not an Agent.** The Dashboard and pattern/heatmap views are deterministic aggregation over recorded Learner performance. They surface data to the Educator; they do not make autonomous decisions, so no "Monitoring Agent" exists.

## Relationships

- A **Course** contains one or more **Learning Paths**
- A **Learning Path** is an ordered sequence of **Blocks**
- A **Block** targets one or more **Objectives**
- A **Summary** orders **Objectives** into the sequence that becomes a **Learning Path**
- A **Class** offers a **Course**/**Learning Path** to many **Learners** (content is reused, not copied per Class)
- A **Learner** is assigned a **Profile** per **Learning Path** (initialized by the entry **Diagnostic Quiz**, reassessed via **Evaluative Quiz** results)
- Each **Block** ends in an **Evaluative Quiz**; on failure the Block undergoes **Regeneration**
- The **Authoring Agent** produces **Objectives**, **Summary**, and **Blocks** from **Sources**, all gated by Educator curation
- The **Runtime Agent** assigns the **Profile** and, on failure, decides regeneration — delegating the actual generation to the **Authoring Agent**
- **Monitoring** (Dashboard) is deterministic aggregation over recorded performance — not an Agent

## Example dialogue

> **Dev:** "When a professor teaches the same content to two classes, do we copy the Learning Path?"
> **Domain expert:** "No — the Path is authored once. Each **Class** just offers the same Path to different **Learners**. That's the reusability principle."
> **Dev:** "And the three tracks in the architecture diagram — are those three Paths?"
> **Domain expert:** "No. Those illustrate the adaptive routing *inside* a Block by **Profile**. The Profile is decided once at Path entry by the **Diagnostic Quiz** and reassessed from **Evaluative Quiz** results — it's not re-diagnosed per Block."

## Flagged ambiguities

- "Menu" was used in the vision/diagram to mean both the discipline-level container and a path — resolved: the container is a **Course**; "Menu" is retired.
- "Trilha" and "Menu" were used interchangeably in the vision — resolved: canonical is **Learning Path**.
- Per-class variation was first described as distinct Paths — resolved: it is a **Class** (offering reusable content), not a duplicated Path.
- Profile-based "paths" (Alta/Média/Baixa) are NOT separate Paths — resolved: profiling routes the Learner through Blocks within one Path.
- **Diagnostic placement / Profile scope** — the vision (§4.1 and "Categorização") put a Diagnostic Quiz at the start of *every Block* and re-profiled the Learner per Block. **Deliberately changed**: the Diagnostic Quiz is now once per **Learning Path** (entry) and the Profile is **Path-scoped but reassessable** via accumulated Evaluative Quiz results — no per-Block re-diagnosis. This is a conscious divergence from the original vision document.
