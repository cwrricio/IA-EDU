# Pedagogy guidelines for generated content (#23)

Reusable criteria the **Authoring Agent** (`api/services/authoring_agent.py`) applies when
it produces a Block. These are encoded in the agent's system `_INSTRUCTIONS` plus the
per-skill prompts; this doc is the human-readable source of truth a professor (or reviewer)
uses at each **Curation Gate**. Scope: *what* the micro generates (quality), complementing
the structural model in #7/ADR-0010.

## The Block narrative arc

A Block is a single micro-learning unit with a deliberate arc — open a loop, then close it:

1. **Problematização** — a concrete, specific real-world situation that makes the topic
   *necessary*. The hook. Never generic ("a empresa X perdeu dados porque…", not "segurança
   é importante").
2. **Objetivos** — what the learner will be able to *do* (see below).
3. **Diagnóstico** (20–30 questions) — measures the starting point: prerequisites + target
   concepts, in increasing difficulty. Drives banding (Alta/Regular/Dificuldade) and routing.
4. **Conteúdo** (3–6 self-contained pages) — builds the bridge from the hook to the
   objectives, concrete → abstract, with worked examples.
5. **Block Recap** — pre-evaluative consolidation.
6. **Avaliativo** (exactly 10 questions) — measures the objectives at application level.
7. **Block Summary** — **explicitly returns to the problematização and resolves it**. If the
   summary doesn't close the loop the block opened, the arc is broken — reject at the Gate.

## Learning objectives

- Start each objective with an **observable action verb** (Bloom): identificar, explicar,
  aplicar, analisar, comparar, calcular, classificar, projetar.
- **Banned**: "entender", "saber", "conhecer", "aprender sobre" — not observable, not
  assessable.
- Each *specific* objective must be answerable by at least one evaluative question.
- The *general* objective summarizes the whole-Block competency.
- Topics cover all objectives with no overlap, ordered by prerequisite.

## Question quality criteria (Diagnostic & Evaluative)

Applied to every multiple-choice item:

- **Exactly one** correct alternative; 4 alternatives total.
- **Plausible distractors** drawn from real, common misconceptions — never absurd, joke, or
  redundant options.
- **No** "todas as anteriores" / "nenhuma das anteriores".
- Clear, unambiguous stem. Avoid negations ("qual NÃO…"); if unavoidable, emphasize them.
- Alternatives of comparable length/structure (length shouldn't hint the key).
- **Vary the position** of the correct answer across questions (don't concentrate on index 0).
- **Diagnostic**: spans prerequisites → target concepts, difficulty increasing. Sized 20–30
  for coverage (ADR-0010).
- **Evaluative**: 10 items, each tied to an objective, at **application** level (transfer to a
  new case), not literal recall.

## Regeneration (sanfona / diversification)

When a learner fails the evaluative, regeneration re-teaches the *same* objectives with a
**different pedagogical approach** not yet tried (e.g. real-world examples → guided steps →
everyday analogies → Socratic questions → case study). The learner's **Approach Affinity**
(#13) biases the choice toward approaches that have worked for them before. Objectives and the
assessed competency stay fixed; framing and examples change.

## Using this at the Curation Gate

The professor reviews and edits every stage before it advances (objectives → topics → blocks),
and edits the generated Base Version in the Canva-like editor (title, body, bullets, quiz
questions/answers, images) before **Publish**. These guidelines are the checklist for that
review; the agent produces a first draft, the professor is accountable for the pedagogy.
