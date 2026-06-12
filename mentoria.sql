-- =============================================================================
-- RELATIONAL SCHEMA — MentorIA
-- Target: PostgreSQL 16+   (ADR-0012)
-- Reconciled against: CONTEXT.md domain model + database.json (seed source)
-- =============================================================================
--
-- This schema is a full rewrite (was Oracle-flavored, JSON-sourced). It now
-- encodes the domain decided across ADR-0007..0013:
--   - Learning Path holds MANY Blocks; a Block IS the old `content_item`  (ADR-0010)
--   - Diagnostic + Profile are PER BLOCK                                  (ADR-0010)
--   - Unbounded Regeneration; the Attempt is the central runtime entity   (ADR-0007/0009)
--   - Two Agents (micro authoring/regen, macro affinity); macro state is
--     a per-Learner durable Approach Affinity, fed by ephemeral Attempts  (ADR-0008)
--   - Emergent Approach vocabulary, versioned Clustering Runs             (ADR-0008)
--   - Per-user BYO API keys, multi-provider                              (ADR-0011)
--   - JWT auth, hashed passwords, encrypted keys                          (ADR-0013)
--
-- Conventions: identity PKs, TEXT over VARCHAR, TIMESTAMPTZ, JSONB for
-- snapshots/emergent data, native ENUMs for stable vocabularies.
-- =============================================================================

-- ----------------------------------------------------------------------------
-- ENUM TYPES
-- ----------------------------------------------------------------------------
CREATE TYPE user_role        AS ENUM ('educator', 'learner', 'admin');
CREATE TYPE llm_provider      AS ENUM ('openai');                 -- ADR-0011: OpenAI-first; extend later
CREATE TYPE profile_band      AS ENUM ('alta', 'regular', 'dificuldade');
CREATE TYPE quiz_kind         AS ENUM ('diagnostic', 'evaluative');
CREATE TYPE class_status      AS ENUM ('active', 'archived');
CREATE TYPE block_stage_type  AS ENUM (
    'problematizacao', 'objetivos', 'quiz_diagnostico', 'conteudo',
    'block_recap', 'quiz_avaliativo', 'block_summary'
);
CREATE TYPE block_run_state   AS ENUM (
    'not_started', 'diagnosed', 'in_content', 'awaiting_evaluative',
    'regenerating', 'passed', 'skipped_alta', 'completed'
);

-- =============================================================================
-- 1. IDENTITY & CREDENTIALS  (ADR-0013, ADR-0011)
-- =============================================================================

CREATE TABLE users (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username       TEXT        NOT NULL,
    email          TEXT        NOT NULL UNIQUE,
    password_hash  TEXT        NOT NULL,            -- argon2; never plaintext (ADR-0013)
    role           user_role   NOT NULL,
    avatar_key     TEXT,                             -- MinIO object key for the profile photo
    bio            TEXT,                             -- short profile description (editable)
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Per-user bring-your-own LLM credentials (ADR-0011). Encrypted at rest.
CREATE TABLE user_api_keys (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider       llm_provider NOT NULL,
    model          TEXT        NOT NULL,            -- e.g. 'gpt-4o'; user-selected
    encrypted_key  BYTEA       NOT NULL,            -- ciphertext; decrypted only in-memory
    is_active      BOOLEAN     NOT NULL DEFAULT true,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, provider)
);

-- Per-user image-generation opt-ins (ADR-0011 cost model, two toggles).
-- educator toggle governs initial authoring (educator key);
-- learner toggle governs runtime regeneration (learner key).
CREATE TABLE user_image_prefs (
    user_id            BIGINT  PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    generate_images    BOOLEAN NOT NULL DEFAULT false
);

-- =============================================================================
-- 2. AUTHORING DOMAIN  (Course → Source → Learning Path → Block → stages)
-- =============================================================================

-- Course = discipline; aggregates many Learning Paths (CONTEXT.md).
CREATE TABLE courses (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    external_key TEXT        UNIQUE,               -- legacy json key, e.g. "course_1746914259"
    title        TEXT        NOT NULL,
    description  TEXT,
    icon         TEXT,
    created_by   BIGINT      NOT NULL REFERENCES users(id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Source = uploaded teaching material; one Source yields one Learning Path.
CREATE TABLE sources (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id    BIGINT      REFERENCES courses(id) ON DELETE CASCADE,  -- nullable: source is uploaded before path exists
    filename     TEXT        NOT NULL,
    storage_ref  TEXT        NOT NULL,             -- object-storage key (MinIO)
    uploaded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Learning Path = one per Source; holds many Blocks.
-- A Class "copy" forks an independent Path (ADR-0006): forked_from_path_id.
CREATE TABLE learning_paths (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id          BIGINT      NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    source_id          BIGINT      REFERENCES sources(id),
    title              TEXT        NOT NULL,
    description        TEXT,
    status             TEXT        NOT NULL DEFAULT 'draft',      -- draft | published | archived (Curation Gate / lifecycle)
    requires_prerequisite BOOLEAN  NOT NULL DEFAULT true,         -- #4: gate Block N behind Block N-1
    allow_blank_answers   BOOLEAN  NOT NULL DEFAULT true,         -- #20: allow leaving quiz questions blank
    forked_from_path_id BIGINT     REFERENCES learning_paths(id), -- ADR-0006 lineage
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Path-level Objectives (general text + specific list).
CREATE TABLE objectives_general (
    learning_path_id BIGINT PRIMARY KEY REFERENCES learning_paths(id) ON DELETE CASCADE,
    body             TEXT NOT NULL
);
CREATE TABLE objectives_specific (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    learning_path_id BIGINT NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
    sort_order       INT    NOT NULL,
    body             TEXT   NOT NULL
);

-- Summary (Ementa): ordered topics; each topic becomes a Block (ADR-0010).
CREATE TABLE summary_topics (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    learning_path_id BIGINT NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
    sort_order       INT    NOT NULL,
    title            TEXT   NOT NULL,
    depth            INT    DEFAULT 3
);

-- Block = the old content_item; MANY per Path; own Diagnostic + Evaluative.
CREATE TABLE blocks (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    learning_path_id BIGINT NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
    summary_topic_id BIGINT REFERENCES summary_topics(id),
    sort_order       INT    NOT NULL,
    title            TEXT   NOT NULL,
    description      TEXT
);

-- The Base Version content = the Block's ordered slides (stages), edited
-- in place by the Educator (Canva-like, structured + JSONB style — ADR-0010).
CREATE TABLE slides (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    block_id     BIGINT           NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
    sort_order   INT              NOT NULL,
    stage_type   block_stage_type NOT NULL,
    title        TEXT,
    body         TEXT,                              -- prose for problematizacao/conteudo/recap/summary
    bullets      JSONB,                             -- optional bullet/objective lists
    style        JSONB,                             -- lightweight visual style (legacy)
    callouts     JSONB,                             -- #15: "Revise"/"Aprofunde"/"Lembre" callout blocks
    layout       JSONB,                             -- Canva-like canvas: positioned/styled elements
    UNIQUE (block_id, sort_order)
);

-- Images: bytes live in object storage (MinIO); DB holds the reference.
CREATE TABLE images (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    storage_ref   TEXT        NOT NULL,             -- MinIO object key
    alt_text      TEXT,
    ai_generated  BOOLEAN     NOT NULL DEFAULT false,
    created_by    BIGINT      REFERENCES users(id), -- whose key/upload produced it
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE slide_images (
    slide_id  BIGINT NOT NULL REFERENCES slides(id) ON DELETE CASCADE,
    image_id  BIGINT NOT NULL REFERENCES images(id),
    sort_order INT   NOT NULL DEFAULT 0,
    PRIMARY KEY (slide_id, image_id)
);

-- Quizzes belong to a slide of kind quiz_diagnostico / quiz_avaliativo.
-- Diagnostic is sized by coverage (~20-30 typical ceiling — ADR-0010).
CREATE TABLE quizzes (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slide_id  BIGINT    NOT NULL UNIQUE REFERENCES slides(id) ON DELETE CASCADE,
    kind      quiz_kind NOT NULL
);
CREATE TABLE questions (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quiz_id       BIGINT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    sort_order    INT    NOT NULL,
    body          TEXT   NOT NULL,
    answer_index  INT    NOT NULL                   -- 0-based index into alternatives
);
CREATE TABLE alternatives (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    question_id BIGINT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    position    INT    NOT NULL,                    -- 0-based, matches answer_index
    body        TEXT   NOT NULL
);

-- =============================================================================
-- 3. OFFERING  (Class / Turma + enrollment)
-- =============================================================================

-- A Class offers ONE Learning Path to a cohort for a term. Copy forks the Path.
CREATE TABLE classes (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    learning_path_id BIGINT       NOT NULL REFERENCES learning_paths(id) ON DELETE CASCADE,
    title            TEXT         NOT NULL,         -- e.g. "Redes 2026/1"
    term             TEXT,
    status           class_status NOT NULL DEFAULT 'active',
    access_code      TEXT         UNIQUE,            -- Kahoot-like join code (students enter it)
    created_by       BIGINT       NOT NULL REFERENCES users(id),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE TABLE enrollments (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_id    BIGINT      NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    learner_id  BIGINT      NOT NULL REFERENCES users(id),
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived    BOOLEAN     NOT NULL DEFAULT false,  -- learner hid this trail from their list (#6)
    UNIQUE (class_id, learner_id)
);

-- =============================================================================
-- 4. RUNTIME (per Learner, per Block) — ephemeral run data (zeroed on copy)
-- =============================================================================

-- Profile per (Learner, Block) — set by that Block's Diagnostic (ADR-0010).
CREATE TABLE block_profiles (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id BIGINT       NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
    block_id      BIGINT       NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
    band          profile_band NOT NULL,
    diagnostic_score NUMERIC(5,2) NOT NULL,         -- percentage that produced the band
    diagnosed_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (enrollment_id, block_id)
);

-- Explicit, resumable run-state machine per (Learner, Block) (Q20).
CREATE TABLE block_run_states (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id      BIGINT          NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
    block_id           BIGINT          NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
    state              block_run_state NOT NULL DEFAULT 'not_started',
    current_attempt_id BIGINT,                       -- FK added after attempts (cyclic)
    updated_at         TIMESTAMPTZ     NOT NULL DEFAULT now(),
    UNIQUE (enrollment_id, block_id)
);

-- Attempt = one regeneration cycle (ADR-0009). Central runtime entity.
-- Content snapshot is a full self-contained JSONB (not a delta) — Q9.
-- approach_description is free text; cluster assignment is versioned (Q10).
-- Attempt #0 references the Base Version (no snapshot).
CREATE TABLE attempts (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    enrollment_id        BIGINT      NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
    block_id             BIGINT      NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
    cycle_number         INT         NOT NULL,       -- 0 = Base Version pass-through
    approach_description  TEXT,                       -- free text; null for cycle 0
    content_snapshot     JSONB,                       -- full served content; null for cycle 0 (refs Base)
    evaluative_score     NUMERIC(5,2),                -- null until the Evaluative is taken
    passed               BOOLEAN,
    answers              JSONB,                       -- #21: learner's selected positions (null = blank), per question
    answer_key           JSONB,                       -- #21: correct positions at submit time (for correct/incorrect/blank)
    paid_by_user_id      BIGINT      REFERENCES users(id),  -- ADR-0011 cost attribution (learner at runtime)
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (enrollment_id, block_id, cycle_number)
);
ALTER TABLE block_run_states
    ADD CONSTRAINT fk_brs_current_attempt
    FOREIGN KEY (current_attempt_id) REFERENCES attempts(id);

-- =============================================================================
-- 5. ADAPTIVE / MACRO  (emergent Approach taxonomy + durable Affinity)
-- =============================================================================

-- Versioned clustering of free-text approach descriptions (Q10).
CREATE TABLE clustering_runs (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes       TEXT
);
CREATE TABLE approach_clusters (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clustering_run_id BIGINT NOT NULL REFERENCES clustering_runs(id) ON DELETE CASCADE,
    label             TEXT   NOT NULL,               -- emergent theme name, e.g. "real-world"
    UNIQUE (clustering_run_id, label)
);
-- An Attempt's approach assigned to a cluster, per clustering run (immutable history).
CREATE TABLE attempt_cluster_assignments (
    attempt_id          BIGINT NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
    approach_cluster_id BIGINT NOT NULL REFERENCES approach_clusters(id) ON DELETE CASCADE,
    PRIMARY KEY (attempt_id, approach_cluster_id)
);

-- Approach Affinity — DURABLE, per Learner, survives Class copy/delete (Q19).
-- A running synthesis the macro maintains; not re-derived from extant Attempts.
CREATE TABLE approach_affinity (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    learner_id  BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    affinity    JSONB       NOT NULL,                -- macro-maintained signal (themes + weights + narrative)
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (learner_id)
);

-- Educator briefings — one living alert per struggling Learner, updated in place (Q13).
CREATE TABLE learner_alerts (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    class_id      BIGINT      NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    learner_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    block_id      BIGINT      REFERENCES blocks(id) ON DELETE CASCADE,
    briefing      TEXT        NOT NULL,              -- macro-generated NL summary, updated in place
    resolved      BOOLEAN     NOT NULL DEFAULT false,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (class_id, learner_id, block_id)
);

-- In-app notifications (bell): per user, emitted on key events (regen ready, learner needs
-- attention, enrolled, etc.). Read state toggled in place.
CREATE TABLE notifications (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind        TEXT        NOT NULL,                -- e.g. 'regen', 'attention', 'enrolled'
    title       TEXT        NOT NULL,
    body        TEXT,
    link        TEXT,                                -- in-app route to open
    read        BOOLEAN     NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notifications_user ON notifications (user_id, read);

-- =============================================================================
-- 6. COURSE-LEVEL PROGRESS  (lightweight last-accessed; from json.progress)
-- =============================================================================
CREATE TABLE enrollment_progress (
    enrollment_id BIGINT PRIMARY KEY REFERENCES enrollments(id) ON DELETE CASCADE,
    last_accessed TIMESTAMPTZ
);

-- =============================================================================
-- INDEXES  (common access paths)
-- =============================================================================
CREATE INDEX idx_paths_course          ON learning_paths        (course_id);
CREATE INDEX idx_blocks_path           ON blocks                (learning_path_id);
CREATE INDEX idx_slides_block          ON slides                (block_id);
CREATE INDEX idx_questions_quiz        ON questions             (quiz_id);
CREATE INDEX idx_alternatives_question ON alternatives          (question_id);
CREATE INDEX idx_classes_path          ON classes               (learning_path_id);
CREATE INDEX idx_enrollments_learner   ON enrollments           (learner_id);
CREATE INDEX idx_profiles_enrollment   ON block_profiles        (enrollment_id);
CREATE INDEX idx_runstate_enrollment   ON block_run_states      (enrollment_id);
CREATE INDEX idx_attempts_enr_block    ON attempts              (enrollment_id, block_id);
CREATE INDEX idx_aca_cluster           ON attempt_cluster_assignments (approach_cluster_id);
CREATE INDEX idx_alerts_class          ON learner_alerts        (class_id, resolved);
CREATE INDEX idx_apikeys_user          ON user_api_keys         (user_id);

-- =============================================================================
-- DESIGN NOTES
-- =============================================================================
-- 1. RUN DATA vs DURABLE LEARNER DATA (ADR-0006/0008/0010):
--    block_profiles, block_run_states, attempts, learner_alerts are per-run
--    (scoped via enrollment → class) and are zeroed when a Class is copied/deleted.
--    approach_affinity is per-Learner and DURABLE — it is NOT scoped to a class
--    and survives class lifecycle. Deleting a class cascades its attempts but
--    leaves approach_affinity untouched (it is a synthesis, not a re-derivation).
--
-- 2. BASE VERSION FORK (ADR-0006): a class copy duplicates the learning_path
--    (forked_from_path_id) and its blocks/slides; simultaneous classes in the
--    same term may share one learning_path_id by reference.
--
-- 3. ATTEMPT SNAPSHOTS (ADR-0009, Q9): content_snapshot is a full JSONB of what
--    the Learner saw that cycle (image refs only, never bytes). Cycle 0 references
--    the Base Version slides and stores no snapshot.
--
-- 4. EMERGENT APPROACH (ADR-0008, Q10): approach_description is immutable free
--    text on the attempt; clustering is versioned via clustering_runs, so reports
--    pin to a run and never silently relabel history.
--
-- 5. COST ATTRIBUTION (ADR-0011, amended): the EDUCATOR's key pays for everything —
--    authoring, runtime regeneration, and the macro. Learners have NO key.
--    attempts.paid_by_user_id therefore always references the owning Educator;
--    user_api_keys / user_image_prefs are Educator-only surfaces.
--
-- 6. SECURITY (ADR-0013): users.password_hash (argon2), user_api_keys.encrypted_key
--    (ciphertext). No plaintext credentials. Identity derives from the JWT, never
--    a request-body user_id.
-- =============================================================================
