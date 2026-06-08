# Prototype — MentorIA UI (issue #16/#17)

⚠️ Throwaway. Delete `MentoriaPrototype.jsx` + the `/prototype` route in App.jsx once #17 lands.

## Question
What should the MentorIA screens look like? Reformulate the ORIGINAL identity
(blue + owl), optimized, across all surfaces — to seed the design system (#17).

## Direction (decided)
**The dark "Direction C" was rejected.** We keep the ORIGINAL visual identity from
`mentoria_nova_trilha.html` + `imagem_exemplo_trilha.jpeg`:
- Blue family (#7dbcea sidebar, #2f96df buttons, #265ee8 strong, #e7f3fc soft),
  orange accent (#ff9300), soft #fbfbfc bg, white cards, soft shadows.
- The **vectorized owl** logo (from the HTML) as the brand mark.
- Inter font.

**Optimized / design flaws fixed:** corrected type scale (titles ~24-28px, not 39px),
sane font-weights (600-700 headings, 400-500 body — no `font-weight:850` everywhere),
sidebar 248px (not 390px), responsive, calmer spacing.

## How to view
`npm run dev` in `app/`, open `/prototype`. Switch screens via the floating bar:
**Login · Gerenciar · Geração · Aluno · Monitorar** (`?screen=aluno`).

## Screens
- **Login** — split blue/white, owl, clean form.
- **Gerenciar Trilhas** — educator shell (blue sidebar), trilha cards w/ status.
- **Geração** — tabs Materiais/Objetivos/Visão/Blocos (faithful to the HTML),
  "cada tópico vira um Bloco"; educator key + image policy inline (ADR-0011: educator-only key).
- **Aluno na Trilha** — content player faithful to the JPEG (blue topbar, owl, bullets,
  "Revise conceitos" / "Aprofunde" = the sanfona, page 5/10, circular arrows).
- **Monitorar Desempenho** — macro dashboard: per-Block profile timeline + living briefing/Intervir.

## Domain note captured this round
**Learners have NO API key — the key is the Educator's only.** All generation
(authoring + runtime regeneration + macro) runs on the Educator's key. ADR-0011 amended;
CONTEXT.md updated. The Usuário/key config is an *educator* surface, not a learner one.

## Verdict — LOCKED ✅
The reformulated **original identity (blue + vectorized owl), optimized** is the chosen
direction, approved for real implementation (not prototype). It seeds the design system (#17).

Locked decisions captured for #17 and the screen issues:
- **Palette:** blue family (#7dbcea / #2f96df / #265ee8 / #e7f3fc soft), orange accent #ff9300,
  soft #fbfbfc bg, white cards, soft shadows. **Soft dark mode** (navy #141c28/#1e2a3b), owl
  re-tinted for contrast, theme toggle kept **discreet**.
- **Brand:** vectorized owl logo (from mentoria_nova_trilha.html). Inter font, corrected type
  scale & weights (no 850 weights / 39px titles).
- **Login:** centered card (original mold); decorative blue shapes ONLY on login.
- **Geração:** centered; tabs Materiais/Objetivos/Visão/Blocos; **drag-to-reorder** blocks;
  image-generation toggle **only on the Blocos tab**; then a **Canva-like final editor**
  (tool rail + canvas + properties) → publishes the Base Version.
- **Aluno:** slide-presentation player, **no top counter bar**, full keyboard nav
  (← → between slides, 1–4 to answer quizzes, Enter to confirm); "Revise/Aprofunde" open
  **modals (side-quests)** — the sanfona surfaced as expandable side content.
- **Monitorar:** **Por aluno / Por trilha** views + **per-student drill-down** page;
  status tags "● Atenção" / "● Em dia" (same style).
- **Perfil:** explicit account + role badge; **API key/model config is Educator-only**
  (Learners have NO key — ADR-0011 amended); two educator image toggles (autoria + regeneração).

The throwaway prototype (`MentoriaPrototype.jsx` + `/prototype` route) can be removed once
#17 lands the real design system and the screens are migrated.
