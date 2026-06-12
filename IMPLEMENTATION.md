# MentorIA — Implementation Status & Roadmap

Resumable checkpoint for the architectural overhaul. Source of truth for *decisions*
is `CONTEXT.md` + `docs/adr/0007–0013`; this file tracks *implementation progress*.

- **Issues (GitHub):** https://github.com/cwrricio/IA-EDU/issues (#1–#23)
- **Kanban board:** https://github.com/users/cwrricio/projects/3
- **Design direction (locked):** original blue + owl identity, optimized + soft dark —
  see `app/src/pages/_prototype/NOTES.md` and the live prototype at `/prototype`.

## How to resume / run

```bash
# Postgres + MinIO + API + Adminer (validated working):
docker compose up -d postgres minio minio-init api adminer
curl http://localhost:8000/health        # → {"status":"ok","db":true}

# Front (dev, fast iteration):
cd app && npm run dev -- --host --port 5173   # http://localhost:5173 (CORS allows only :5173)
```

Ports: Postgres host **5433**→5432 (avoids a local Postgres on 5432); MinIO 9000 (S3) /
9001 (console); **Adminer 8080** (DB browser); API 8000; web 5173. Postgres applies
`mentoria.sql` on first boot (drop the `pgdata` volume to re-apply: `docker compose down -v`).

**Inspect the data:** Adminer at http://localhost:8080 (PostgreSQL · server `postgres` ·
mentoria/mentoria/mentoria), MinIO console at http://localhost:9001 (mentoria/mentoria123).
Full guide: `docs/DATA-ACCESS.md`.

**Test users:** **admin `admin@mentoria.edu` / `admin123`** (super-user — full access);
educator `emanuel@mentoria.edu` / `emanuel123` and `teacher@teacher.com` / `123`;
learner `estudante@mentoria.edu` / `estudante123` (enrolled in classes with content — recreate
with `docker compose exec api python scripts/seed_test_users.py`).

## Task roadmap (dependency order)

| # | Task | Issues | Status |
|---|------|--------|--------|
| 1 | Dockerize stack (API + web + Postgres + MinIO) | #1 | **done** (web container deferred) |
| 2 | Postgres schema + seed import from `database.json` | #2 | **done** |
| 3 | JWT auth (argon2) + role/ownership enforcement | #3, #4 | **done**: login + per-controller enforcement; legacy progress/course hardened (#4) |
| 4 | Educator BYO key + provider-abstracted OpenAI client | #5, #6 | **done** |
| 5 | Authoring pipeline (Block per content, Diagnostic 20–30, Block Summary) | #7 | **done** (verified with real key) |
| 6 | Adaptive runtime (run-state machine + unbounded regeneration) | #10, #11, #12 | **done via TDD**: state machine, endpoints, **regeneration on the educator key** (sanfona); #12 image policy ON/OFF on regeneration (educator key -> MinIO) |
| 7 | Macro Agent (Affinity + Clustering Runs + briefings) | #13, #14, #15 | **done via TDD**: deterministic affinity (feeds regen), AGNO briefings, clustering run |
| 8 | Migrate front to the new design system | #17–#22 | **done**: #17, #18 Login, #19 Home, #20 Block Player, #21 full (Perfil/Trilhas/Geração/Canva/Monitorar), #22 Source upload+MinIO+DB |
| 9 | Canva editing + AI images | #8, #9 | **done via TDD**: rich freeform canvas (heading/subtitle/text/list/image/quiz, drag+resize, rich text, zoom, drag-drop upload) saved as `slides.layout` and rendered in the player; image gen + upload on educator key -> MinIO |
| 10 | Pedagogy review of generated content | #23 | **done**: prompts encode narrative arc + question-quality criteria; `docs/PEDAGOGY.md` guidelines |
| 11 | DB inspection tooling | — | Adminer (web DB browser) on :8080; `docs/DATA-ACCESS.md` (Postgres/MinIO/Adminer access) |
| 12 | Sharing + slide design system | #20/#21 | **done via TDD**: Kahoot-like access codes (`classes.access_code`) + join-by-code + share (WhatsApp/e-mail/link); redesigned student home (continue + join); slide design system (`SlideShell` chrome) + one-question-per-slide quiz; `docs/SLIDE-DESIGN.md`; prototype at `/ui/slides` |
| 13 | Profiles, notifications, learner shell | — | **done via TDD**: avatar+bio profiles (`/me/profile`, `/me/avatar`), in-app notifications bell (`/me/notifications`), learner performance (`/me/performance`); LearnerShell sidebar (like educator) + dark mode; dynamic educator home (real counts + attention list) |

Other issues on the board: #16 prototype (**done**). Front cleanup **done** (throwaway
prototype, `/ui` showcase, and the entire old front removed; bundle JS 528->365kB).

**All tracked issues (#3–#23) are implemented.** The adaptive loop is now closed
end-to-end: a failed Evaluative → regeneration (new approach + #12 images, educator key)
→ the learner is served the regenerated snapshot and scored against ITS answer key →
retry, unbounded until pass. Answer keys never cross the wire (base or snapshot).

Known follow-up, not blocking: deep prune of now-orphaned legacy component dirs
(already tree-shaken out of the bundle).

## Done so far

### #1 — Dockerize (core validated)
- `docker-compose.yml`: postgres, minio, minio-init (bucket), api, web. `docker compose config` valid.
- `api/Dockerfile`, `app/Dockerfile`, `.dockerignore` for both.
- **`requirements.txt` rewritten** (resolved a merge conflict; dropped groq/oracledb;
  added Postgres/JWT/argon2/cryptography/openai/minio/pypdf).
- `/health` endpoint (lazy DB check) added to `api/main.py`.
- **Boot fixes** so the API imports without the old stack:
  - `services/llm_service.py`: Groq import made **lazy** (real OpenAI swap is #6/Task 4).
  - `controllers/document.py`: `PyPDF2` → `pypdf`; removed module-level `LLMService()`.
- **Verified:** Postgres `healthy` + `mentoria.sql` applied clean (27 tables, 7 enums, 0 errors);
  MinIO `healthy` + bucket `mentoria-assets/`; API `healthy`, `/health` → `db:true`.
- **Remaining:** bring up the `web` container (conflicts with local dev on :5173) to call #1 fully done.

### #17 (front) — design system done (extracted from the locked prototype)
- `app/src/ui/`: `theme.jsx` (tokens light/soft-dark incl. `circle*`/`white` + `ThemeProvider`/
  `useTheme`), `Owl.jsx`, `Icon.jsx` (`Icon`+`ICONS`), `Shell.jsx` (educator sidebar+topbar),
  `components.jsx` (Button, Card, Field, Input, Pill, Tag, RoleChip, ThemeToggle, **Switch**,
  **BgShapes**, **Tabs**), and `index.js` barrel. Faithful to `_prototype/NOTES.md` locked decisions.
- **Review surface:** gallery route `/ui` (light/dark) + `/ui/shell`. Production build passes.
- Note: `theme.js`→`theme.jsx` (it returns JSX; esbuild won't parse JSX in `.js`).
- The throwaway prototype (`app/src/pages/_prototype/`, route `/prototype`) stays as the visual
  reference; delete it + `/ui` showcase once screens #18–#22 are migrated.

### #18 Login + #21 Perfil — migrated & wired to the real API (verified)
- `services/api.js`: axios request interceptor attaches `Authorization: Bearer` from the stored
  access token; `storeSession`/`clearSession`/`currentUser` helpers; key/image-prefs methods.
  App wrapped in `ThemeProvider`; role gate fixed (`learner`, not `student`).
- `components/EducatorShell.jsx`: wires the design-system `Shell` to react-router nav + logout.
- **Login** (`pages/login-page`): real `POST /api/login`, persists the JWT session, themed errors.
- **Perfil** (`pages/perfil`, route `/perfil`): educator key config on `/keys` + `/image-prefs`
  (secret never shown — masked metadata only). One functional image toggle; the second
  (regeneration) is pending the #12 image-ON path (#9).
- **Dev note:** the API CORS allows only `http://localhost:5173`, so run the front on **5173**.
### #19 Home — migrated & wired (verified)
- **Backend (TDD, 44 tests):** `controllers/catalog.py` + `services/catalog_service.py` —
  `GET /api/my/paths` (educator's own Learning Paths + block/class counts, from Postgres) and
  `GET /api/my/enrollments` (learner's enrolled Paths). Identity from JWT; 403 wrong-role, 401 no token.
  The legacy `controllers/course.py` (`/courses*`, on `database.json`) is **not** used by the new front.
- **Front (`pages/home`):** role-aware landing — educator sees their trilha cards (real counts),
  learner sees enrolled paths. Login now redirects here; `EducatorShell` nav shows **only migrated
  screens** (Home, Perfil) so nothing falls through to the old front.
### #20 Block Player — migrated & wired (verified end-to-end)
- Learner flow: Home (enrolled paths, clickable) → `/trilha/:enrollmentId/:pathId` (blocks list,
  `GET /paths/{id}/blocks`) → `/bloco/:enrollmentId/:blockId` (`pages/bloco`).
- Player drives the **real runtime**: diagnostic → `POST .../diagnostic` (band/route; alta → "você
  já domina", skip) → content slides (‹ ›/keyboard) → evaluative → `POST .../evaluative`
  (pass → done; fail → "Gerar nova versão" → `POST .../regenerate` on the educator key, then retry).
- Verified: learner login → path → block → answered the 5-question diagnostic → scored → routed to
  the content slides (1/9). Answer keys never reach the client.
- Fixed a design-system bug: `Card` now forwards props (`onClick` was dropped), so card clicks navigate.
- Remaining: #21 Geração (generate-blocks UI) + Monitorar (needs a class-analytics endpoint),
  #22 Upload/Source.

### Authoring Agent on AGNO + HITL Geração (ADR-0002/0005/0008; #7/#21/#22) — done
ADR-0002 chose AGNO but it had never been built (code called OpenAI directly). Now realized:
- **`services/authoring_agent.py`** — the micro/Authoring Agent on **AGNO** (`agno` dep),
  `AuthoringAgent.for_educator` on the educator's key (ADR-0011). Skills: `analyze_source`,
  `propose_objectives`, `derive_summary`, `generate_block`, `regenerate_block`. Structured stages
  use AGNO `output_schema` (Pydantic). **AGNO doesn't raise on provider errors** (returns
  `status=error` + text) → `_check()` surfaces a clean 400. `educator_agent` dependency.
- Generation routed through the Agent: authoring generate-blocks, runtime regeneration, and the
  upload/objectives/syllabus controllers. Deterministic work stays LLM-free (litmus test).
- **HITL pipeline (Curation Gate):** `POST /sources` (upload→analyze), `suggest-objectives|topics`
  (Agent proposes) + `PUT objectives|topics` (educator edits/saves), `POST publish` (draft→published),
  `GET /paths/{id}` (wizard detail). `learning_paths.status` (draft|published).
- **Front `pages/geracao`** rebuilt as a 5-step wizard (Materiais → Objetivos → Tópicos → Blocos →
  Publicar): the Agent suggests each stage, the professor edits/validates, then generates + edits in
  the Canva editor + publishes. Trilhas list shows Rascunho/Publicada.
- Tests inject the Agent (offline): 59 pass. Real suggestions/generation need a valid OpenAI key
  (seed key is `sk-test-…` → clean "verifique sua chave no Perfil").

### #21 Geração (create trilha) + Canva-like editor — migrated & wired (verified)
- **Backend (TDD, 52 tests):** `POST /api/paths` (create course+path+objectives+summary topics,
  educator-owned); `GET /api/blocks/{id}` + `PUT /api/blocks/{id}/slides` (read/save the Base Version,
  ownership-enforced); `generate-blocks` now translates OpenAI auth/errors to clean 400/502.
- **Front:** `pages/geracao` (`/trilhas/nova`) — title + objectives + drag-to-reorder topics
  ("cada tópico vira um Bloco") + image toggle → create → **Gerar blocos com IA** (educator key) →
  lists generated blocks, each opening the editor. `pages/editor` (`/editor/:blockId`) — Canva-like
  slide rail + canvas preview + properties panel; **Publicar** saves via PUT. "+ Nova trilha" on
  Gerenciar Trilhas.
- **Verified:** create-trilha persists; editor loads block 6's 11 slides + edits title/body.
  Generation needs a **real** OpenAI key — the seed key is `sk-test-…` (fake), so it returns the
  clean "Chave de IA inválida — atualize no Perfil" message. Safe on auth failure (the LLM call
  precedes the block-replace, so no data loss).
- Remaining: #21 Monitorar (needs a class-analytics endpoint), #22 Upload/Source.

### #2 — Seed import (done)
- `api/scripts/seed_from_json.py` imports `database.json` → Postgres (run:
  `docker compose exec api python scripts/seed_from_json.py`; idempotent — truncates first).
  `database.json` is mounted read-only into the api container at `/app/seed/`.
- **Verified:** users=3, courses=6 (match JSON); paths=6, blocks=25, slides=242, quizzes=48,
  classes=3, enrollments=7. Passwords argon2id; roles mapped (admin/learner/educator);
  quizzes carry questions+alternatives; enrollment_progress timestamps set.

### #3 — Auth (login done)
- `services/db.py` (SQLAlchemy-Core Postgres layer), `services/auth.py` (argon2 verify,
  JWT access/refresh, `get_current_user`/`require_role`), `login_service` on Postgres,
  `controllers/auth` (`/login` tokens, `/refresh`, `/me`). Verified end-to-end.
- Enforcement (#4): applied per-controller as each migrates (already on the generation
  endpoints — educator-only, token identity). Legacy JSON controllers (progress/course)
  still take body `user_id`; cleaned up when rebuilt on Postgres.

### #5+#6 — Educator BYO key + OpenAI client (done)
- `services/crypto.py` (Fernet), `services/keys_service.py`, `controllers/keys.py`
  (educator-only `/keys`, `/keys/validate`, `/image-prefs`).
- `services/llm_service.py`: **OpenAI** client (Groq removed); `LLMService.for_educator()`
  + `educator_llm` dependency. Generation controllers route to the educator key.
- **Verified:** no key → 400; learner → 403; key stored Fernet-encrypted (never returned);
  generation with key → 200.

### #7 — Authoring pipeline (done, verified with a real key)
- `llm_service.generate_block` (new-model Block), `services/authoring_service.py`
  (one Block per topic → persists blocks/slides/quizzes), `controllers/authoring.py`
  (`POST /paths/{id}/generate-blocks` educator+ownership, `GET /paths/{id}/blocks`).
- Fixed a latent bug: the `generate_*` methods had been nested inside `educator_llm`
  (so #6's generation was silently hitting fallbacks) — methods restored to the class.
- **Verified (gpt-4o-mini):** 1 real Block, full stage sequence incl. **block_summary**,
  diagnostic **21** (20–30), evaluative 10, persisted. Test user: educator **Emanuel**
  (`emanuel@mentoria.edu` / `emanuel123`), who owns path 1.

### #10+#11+#12 (HTTP) — runtime endpoints + regeneration (done via TDD)
- `controllers/runtime.py`: `POST /api/enrollments/{id}/blocks/{id}/diagnostic`, `.../evaluative`,
  and `.../regenerate`. Learner identity from the JWT, enrollment-ownership enforced (#4/ADR-0013):
  no token → 401, non-owner → 403. Wired in `main.py`.
- **Regeneration (#11/#12):** the learner triggers it but it runs on the **Educator's key**
  (`_resolve_block_educator` → path/course owner; `paid_by_user_id` = educator, ADR-0011).
  `llm_service.regenerate_block` rotates a pedagogical Approach not yet tried (sanfona/diversify,
  ADR-0007/0008); `runtime_service.regenerate` persists the Attempt snapshot and reopens the run
  (`regenerating` → `awaiting_evaluative`, unbounded). LLM is injected via the `get_regenerator`
  dependency, so tests override it (no real OpenAI).
- **#12 image policy:** the OFF/default path (text/structure only, reuse Base Version images) is
  in place; the ON path (AI images on the educator key → MinIO) is pending **#9** plumbing.
- **Learner read-side:** `GET /api/enrollments/{id}/blocks/{block_id}` returns the playable Block
  (stages + content + quiz questions/alternatives) plus the learner's run state + Profile.
  **The answer key (`answer_index`) is never serialized** — scoring is server-side only (a test
  asserts it never crosses the wire). Completes the loop: GET → diagnostic → route → evaluative →
  regenerate → retry.
- `tests/test_runtime_endpoints.py` + `tests/test_runtime_service.py` (38 total): banding/routing,
  evaluative pass, regeneration reopen + educator cost attribution, block fetch (no answer leak),
  auth + ownership on every endpoint.

## Next step
**Task 7 / Macro Agent** (#13 per-Learner Approach Affinity, #14 versioned Clustering Runs over
the free-text approaches, #15 Educator briefings/digest) — feeds the micro's diversification.
Image plumbing **#9** (authoring image toggle → MinIO) unblocks the #12 image-ON path.

### Done in this session
- **Monitorar (#21)**: `GET /api/my/class-stats` (per-path/block band distribution, per-learner
  Atenção/Em dia); 9 new TDD tests (70 total). Frontend `pages/monitorar` — two tabs (Por Trilha /
  Por Aluno), band color bars, progress bar, attention banner. Added to Shell nav.
- **Auth hardening (#4)**: `controllers/progress.py` and `controllers/course.py` — all mutable
  endpoints now require `get_current_user`; user identity from JWT, never from body.
- **Source MinIO persistence (#22)**: `services/storage_service.py`; `POST /sources` now uploads to
  MinIO (key `sources/{uuid}/{filename}`) + inserts into `sources` table → returns `source_id`. 
  `POST /paths` accepts `source_id` and back-fills `sources.course_id`. `sources.course_id` made 
  nullable (migrated live + `mentoria.sql` updated). 2 new persistence tests. Wizard passes 
  `source_id` on path creation.
- **Token TTL + 401 handler**: Access token 30 min → 8 h; axios response interceptor clears session
  and redirects to `/login` on 401.
- **conftest cleanup**: fixture teardown now deletes ALL courses/classes by the test educator + 
  orphaned sources (prevents FK-blocked user deletion across tests).

## UX/runtime fixes batch (branch `grill`, 137 tests)
- **Images (#3)**: presigned URLs (1h TTL) were baked into slide `layout` JSON, so manually
  added images vanished for learners. Now re-signed from `image_id` on every read
  (`image_service.hydrate_layout_urls` / `hydrate_image_list`) in both the educator and learner
  views. `generate_path_blocks` now attaches one AI illustration per Block (educator key, policy ON).
- **Sanfona regeneration (#5/#6)**: `regenerate_block` seeds from the prior artifact
  (`runtime_service.prior_artifact` = latest snapshot or reconstructed Base Version) and EXPANDS it;
  `_enforce_sanfona` guarantees prior laminas are never dropped and problematização stays fixed.
  `/regenerate` validates produced content (502 on empty) so a failed gen no longer silently yields
  an empty "new version". Learner restarts the block from the start.
- **Sequential blocks (#4)**: `learning_paths.requires_prerequisite` (default true); `block_locked`
  + `list_blocks_for_learner` gate Block N behind N-1 (done blocks stay revisitable);
  `PUT /paths/{id}/prerequisite` toggle (UI in the generation wizard). Learner blocks page shows lock/done.
- **Archive/delete published path (#10)**: fixed a real FK bug — `classes.learning_path_id` lacked
  ON DELETE CASCADE, so deleting any published path failed. `PUT /paths/{id}/status`
  (archived/published); archived paths leave the learner catalog + reject new joins. Reusable
  `ConfirmModal` replaces `window.confirm` (trilhas + editor quiz delete).
- **Chrome polish (#2/#7/#8/#9)**: removed top-right "Sair" (logout lives in the sidebar); RoleChip
  shows the profile avatar on slide screens; Bell + ThemeToggle are borderless transparent icons.
- **Tabs (#11)**: underline → segmented control in the blue identity.
- **Learner Início (#1)**: now a progress dashboard (stats + progress bar + "continue de onde parou");
  Minhas Trilhas split into its own `/minhas-trilhas` page (catalog + join).

## Runtime/UX batch 2 (branch `grill`, 138 tests)
- **Block player rework**: #13 stages now play in order — problematização+objetivos (intro)
  BEFORE the diagnostic, then conteúdo+recap, evaluative, summary (`bloco/index.jsx` splits
  intro/body/summary). #14/#19 diagnostic-result screen with per-band feedback. #16 diagnostic
  is once-only (`submit_diagnostic` idempotent) and the player resumes by run state. #22 quiz
  keyboard nav (↑/↓ focus, space select, enter confirm+next). #18 regen disclaimer removed.
  #17 theme toggle white on blue bars (`ThemeToggle onDark`).
- **Share/access (#12/#11)**: `/login?code=` auto-joins and lands in the trail; richer
  multi-line WhatsApp message (URL auto-links). Join URL uses `window.location.origin`.

## Batch 2 — editor/canvas/dashboards (branch `grill`, 144 tests)
- **#14 geração/editor**: drag&drop file upload + grip-handle topic reorder; spinners
  (PDF analysis + block generation); prominent analyzed-material summary card; auto-growing
  textareas for objectives/topics (no truncation); explicit back-button labels.
- **#15 canvas**: `slides.callouts` (JSONB) — AI generates Revise/Aprofunde callouts per
  content page, rendered for the learner as the reference's "dois bloquinhos" and editable in
  the editor (CalloutEditor). Add/delete slides in the canvas (POST/DELETE endpoints). Editor
  shortcuts: Del removes the selected element, Ctrl/Cmd+Z undoes. (Remaining polish: styled
  canvas defaults + perf tuning.)
- **#13/#21 dashboards**: `attempts.answers`/`answer_key` (JSONB) store per-question answers;
  `path_attempt_detail` + `GET /my/paths/{id}/detail` power a Monitorar "Ver detalhe →" modal
  (learner → block → attempt → question grid ✓/✕/·).
- **#12/#20 blank policy**: `learning_paths.allow_blank_answers` (educator toggle); the player
  enforces it (`allowBlank`), and blanks are counted distinctly in the dashboard.
- **#16/#11 share/access**: `/login?code=` lands straight in the trail; richer WhatsApp message.
- **#10/#11/#13/#14/#16/#17/#18/#19/#22 runtime**: stage order fix, diagnostic feedback,
  once-only diagnostic + resume, keyboard quiz nav, white theme toggle, disclaimer removed.

## Batch 3 — fixes round (branch `grill`, 147 tests)
- **Delete trail (#1)**: real bug — `block_profiles/block_run_states/attempts/learner_alerts`
  referenced blocks with NO cascade, so deleting a path with learner data raised a FK violation
  (an unhandled 500 that the browser reported as a misleading CORS error). Added ON DELETE
  CASCADE to those block_id FKs (live + schema).
- **Monitor drill-down (#2)**: now a dedicated page `/monitorar/:pathId` (sidebar kept), not a modal.
- **Editable affordances (#3)**: edit-hint pills + ✎ icons across the generation wizard steps.
- **WYSIWYG preview (#4)**: editor '👁 Pré-visualizar' renders the slide in the final design-system
  (SlideShell + ContentBody + callouts), reusing the learner components. ContentBody now always
  renders callouts (even with a layout) so editing doesn't drop them.
- **Regeneration design + depth (#5/#6)**: sanfona prompt produces callouts + topicos and seeds
  existing callouts; both generation and regeneration demand rich, in-depth content (2-4
  substantial paragraphs + key-point bullets), not thin one-liners.
- **Image reliability**: authoring reports {generated, failed, error} (surfaced in the wizard);
  on-demand '✦ Imagem IA' retry button in the editor; bounded image timeout; dedicated image model.

## Batch 4 — admin, archive, lighter content, responsive (branch `grill`, 160 tests)
- **Admin super-user (#8)**: `require_role` treats `admin` as passing every gate; catalog/monitor
  span ALL educators when the caller is admin; ownership checks bypassed for admin. Seed
  `admin@mentoria.edu` / `admin123` (`_upsert_user`). Frontend: EducatorShell + RoleChip render
  the admin identity; routes already allowed non-learners. Verified end-to-end (admin sees all trilhas).
- **Student archive trails (#6)**: `enrollments.archived` (per-learner, live + schema);
  `GET /my/enrollments?archived=`, `PUT /enrollments/{id}/archive` (owner-only). Minhas Trilhas:
  Ativas/Arquivadas tabs + archive/restore action on each card (PathCard `action` slot).
- **Lighter slides + expandable callouts (#4/#5)**: generation/regeneration now write an ENXUTO
  1-paragraph lamina; the dense explanation lives in callout `detalhe`. Learner callouts are
  clickable and open a right-hand drawer (titulo + detalhe + tópicos); editor gains a `detalhe` field.
- **Varied regeneration layouts (#7)**: agent stamps a `layout_variant` per pedagogical approach;
  `_snapshot_to_stages` applies it as each content lamina's `layout.order` (SECTION_VARIANTS), so a
  new version is arranged differently — not just re-worded. Sanfona still expands (never deletes).
- **Editor polish (#1/#3)**: zoom moved to a centered floating pill in the canvas; formatting
  toolbar centered with active-state borders (queryCommandState), recent colors (persisted) +
  RGB picker; format actions snapshot first so Ctrl+Z reverts colors too.
- **Topbar alignment (#2)**: bell/role-chip/theme-toggle share a 36px line height, centered.
- **Monitor at scale (#9)**: Por Aluno gets search + status chips + sortable columns + pagination;
  Por Trilha gets search + "só com atenção" filter + counts.
- **Responsive (#10)**: `useMediaQuery`/`useIsMobile`; Shell sidebar becomes an off-canvas drawer
  on ≤820px (desktop unchanged); global mobile CSS trims page gutters; editor stacks (rail → strip).
  Verified with Playwright at 1280px and 390px.

## Known cleanup owed (not blocking)
- The editor canvas is freeform-layout-based while the design-system is structured — the preview
  reconciles them for viewing, but a true structured WYSIWYG editor remains a larger future step.
- Merge conflicts still open in `package-lock.json` (root) and `.gitignore`
  (`api/requirements.txt` and `app/package-lock.json` were resolved during this work).
- `services/llm_service.py` still references Groq under the lazy import — replaced in Task 4 (#6).
- Course→Path/Block vocabulary: schema already uses the new names; the old JSON seeds map onto them (Task 2).
