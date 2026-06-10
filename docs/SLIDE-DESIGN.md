# Slide design system

Every slide the learner sees is composed of two layers — keep them separate.

## 1. Chrome (standard, non-editable, dynamic) — `SlideShell`
Rendered by the player around *every* slide; the professor never edits it:
- **Owl** logo top-left + **trail name** (dynamic, from the Learning Path) + a **kicker** with
  the live counter: `Conteúdo 5/10`, `Pergunta 3/24`, `Diagnóstico`, `Avaliação`.
- A centered **x/x** counter pill at the bottom.
- Top app bar: trail name + course subtitle, back/exit.
- Identity: blue (`t.blueBar`/`t.blueBtn`) as the accent; soft-blue (`t.blueSoft`) blocks;
  rounded corners; subtle shadow; no heavy borders.

Implemented in `app/src/pages/bloco/index.jsx` → `SlideShell`.

## 2. Body (the content) — two sources
- **Designed (`slides.layout`)**: the freeform Canva canvas (heading/text/list/image),
  rendered faithfully (16:9) by `LayoutSlide`. This is what the professor builds in the editor.
- **Structured fallback** (`ContentBody`): when a slide has no layout yet, title/body/bullets/
  images render with the standard identity — title bold, bullets inside a **soft-blue rounded
  block**, images in rounded frames. Generated slides look consistent out of the box.

## 3. Quizzes — ONE question per slide
A quiz (diagnostic 20–30, evaluative 10) is a single stage but **paginated one question per
slide** (`QuizPlayer`), so it never looks like a 50-page slide:
- **Segmented progress bar** at top (one segment per question — the "mini-lâminas" inside the
  frame): filled = answered, highlighted = current.
- Big **A–D** lettered options; selected one in blue.
- Prev / Next; keyboard `1–6` to pick, `←/→` to move; **submit on the last question**.
- Scoring is server-side; answer keys never reach the client (base or regenerated snapshot).

## Authoring vs display
The editor edits only the **body** (the canvas). The **chrome** (owl, trail name, x/x) is added
at display time, so it stays consistent and always reflects live position/counts. Generated
content already follows the identity via `ContentBody`; opening the editor turns it into an
editable `layout` (see `docs/PEDAGOGY.md` for what the generator produces).
