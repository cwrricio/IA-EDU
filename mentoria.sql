-- =============================================================================
-- RELATIONAL SCHEMA - LEARNING PLATFORM
-- Target: MySQL 8+
-- Source: JSON non-relational database
-- =============================================================================
-- 
-- ANALYSIS NOTES:
--
-- The original JSON uses two anti-patterns typical of document stores:
--   1. Object keys as IDs (e.g., users."1", courses."course_1746914259")
--   2. Deeply nested arrays embedded inside parent documents
--
-- These were decomposed into proper relational tables with surrogate PKs where
-- natural keys were strings, and junction/child tables for every nested array.
--
-- Naming conventions:
--   - All Portuguese field names translated to English
--   - Snake_case throughout
--   - Timestamps stored as INT (Unix epoch, as found in the source)
--     or VARCHAR(30) for the Brazilian date strings already present
--   - Boolean flags stored as TINYINT(1) with CHECK (0,1)
--   - Arrays-of-strings stored in child tables (no VARCHAR arrays)
-- =============================================================================


-- ---------------------------------------------------------------------------
-- 1. USERS
-- ---------------------------------------------------------------------------
-- Source: users.{id}
-- Roles observed: 'admin' | 'student' | 'teacher'
-- The original numeric string keys (1, 2, 3) become the PK.
-- ---------------------------------------------------------------------------

CREATE TABLE users (
    id          INT          NOT NULL,
    username    VARCHAR(255)   NOT NULL,
    password    VARCHAR(255)   NOT NULL,   -- store hashed in practice
    email       VARCHAR(255)   NOT NULL,
    role        VARCHAR(20)    NOT NULL,

    CONSTRAINT pk_users         PRIMARY KEY (id),
    CONSTRAINT uq_users_email   UNIQUE      (email),
    CONSTRAINT ck_users_role    CHECK       (role IN ('admin', 'student', 'teacher'))
);


-- ---------------------------------------------------------------------------
-- 2. COURSES
-- ---------------------------------------------------------------------------
-- Source: courses.{course_id}
-- The original key (e.g. "course_1746914259") is kept as natural key but we
-- add a surrogate PK so foreign keys are numeric and stable.
-- created_by references users(id).
-- Optional metadata fields (status, date, icon, _timestamp) are nullable
-- because not all courses have them.
-- ---------------------------------------------------------------------------

CREATE TABLE courses (
    id              INT          NOT NULL AUTO_INCREMENT,
    external_key    VARCHAR(100)   NOT NULL,   -- original JSON key, e.g. "course_1746914259"
    title           VARCHAR(500)   NOT NULL,
    description     BLOB,
    created_by      INT          NOT NULL,
    created_at      VARCHAR(30),               -- original format: "DD/MM/YYYY HH24:MI:SS"
    icon            VARCHAR(100),
    status          VARCHAR(50),
    updated_at      VARCHAR(100),              -- original "date" field
    timestamp_ms    INT,                     -- original "_timestamp" (epoch ms)

    CONSTRAINT pk_courses               PRIMARY KEY (id),
    CONSTRAINT uq_courses_external_key  UNIQUE      (external_key),
    CONSTRAINT fk_courses_created_by    FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT ck_course_status         CHECK       (status IN ('nao iniciado', 'em andamento', 'finalizado'))
);


-- ---------------------------------------------------------------------------
-- 3. COURSE OBJECTIVES
-- ---------------------------------------------------------------------------
-- Source: courses.{id}.steps.objectives
-- general  -> single text field on the table
-- specific -> array decomposed into course_specific_objectives
-- ---------------------------------------------------------------------------

CREATE TABLE course_objectives (
    id          INT          NOT NULL AUTO_INCREMENT,
    course_id   INT          NOT NULL,
    body     BLOB            NOT NULL,

    CONSTRAINT pk_course_objectives         PRIMARY KEY (id),
    CONSTRAINT uq_course_objectives_course  UNIQUE      (course_id),    -- 1-to-1 with courses
    CONSTRAINT fk_course_objectives_course  FOREIGN KEY (course_id) 
                                            REFERENCES courses (id) ON DELETE CASCADE
);


-- Each item in objectives.specific[]
CREATE TABLE course_specific_objectives (
    id                      INT  NOT NULL AUTO_INCREMENT,
    course_objective_id     INT  NOT NULL,
    sort_order              INT  NOT NULL,    -- preserves original array "id" field
    body                    BLOB    NOT NULL,    -- original field was "text"

    CONSTRAINT pk_course_specific_objectives    PRIMARY KEY (id),
    CONSTRAINT fk_cso_course_objective          FOREIGN KEY (course_objective_id)
                                                REFERENCES course_objectives (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 4. SYLLABUS TOPICS
-- ---------------------------------------------------------------------------
-- Source: courses.{id}.steps.syllabus.topics[]
-- depth is always 3 in the data but kept as a column for flexibility.
-- sort_order mirrors the original sequential "id" inside each course's array.
-- ---------------------------------------------------------------------------

CREATE TABLE syllabus_topics (
    id          INT          NOT NULL AUTO_INCREMENT,
    course_id   INT          NOT NULL,
    sort_order  INT          NOT NULL,       -- original "id" value
    title       VARCHAR(1000)  NOT NULL,
    depth       INT          DEFAULT 3,

    CONSTRAINT pk_syllabus_topics           PRIMARY KEY (id),
    CONSTRAINT fk_syllabus_topics_course    FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 5. CONTENT ITEMS  (lessons / modules)
-- ---------------------------------------------------------------------------
-- Source: courses.{id}.steps.content.content_items[]
-- Each content_item belongs to one course and has its own sort_order.
-- learning_objectives and related_objectives are string arrays,
-- decomposed into child tables.
-- ---------------------------------------------------------------------------

CREATE TABLE content_items (
    id          INT          NOT NULL AUTO_INCREMENT,
    course_id   INT          NOT NULL,
    sort_order  INT          NOT NULL,       -- original sequential "id"
    title       VARCHAR(1000)  NOT NULL,
    description BLOB,
    body        BLOB,                           -- original "content" field

    CONSTRAINT pk_content_items         PRIMARY KEY (id),
    CONSTRAINT fk_content_items_course  FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
);

-- learning_objectives[] strings
CREATE TABLE content_item_learning_objectives (
    id              INT  NOT NULL AUTO_INCREMENT,
    content_item_id INT  NOT NULL,
    sort_order      INT  NOT NULL,
    body            BLOB    NOT NULL,

    CONSTRAINT pk_cilo      PRIMARY KEY (id),
    CONSTRAINT fk_cilo_item FOREIGN KEY (content_item_id) REFERENCES content_items (id) ON DELETE CASCADE
);

-- related_objectives[] strings
CREATE TABLE content_item_related_objectives (
    id              INT  NOT NULL AUTO_INCREMENT,
    content_item_id INT  NOT NULL,
    sort_order      INT  NOT NULL,
    body            BLOB    NOT NULL,

    CONSTRAINT pk_ciro      PRIMARY KEY (id),
    CONSTRAINT fk_ciro_item FOREIGN KEY (content_item_id) REFERENCES content_items (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 6. SLIDES
-- ---------------------------------------------------------------------------
-- Source: content_items[].slides[]
-- Slides are polymorphic: the "tipo" field drives which columns are relevant.
-- Known types: problema | objetivos | quiz_diagnostico | quiz_avaliativo |
--              quiz_aval | conteudo | resumo
-- All shared columns live here; type-specific structured data lives in child
-- tables below.
-- ---------------------------------------------------------------------------

CREATE TABLE slides (
    id              INT          NOT NULL AUTO_INCREMENT,
    content_item_id INT          NOT NULL,
    sort_order      INT          NOT NULL,
    slide_type      VARCHAR(50)    NOT NULL,   -- original "tipo"
    title           VARCHAR(1000),             -- original "titulo"

    CONSTRAINT pk_slides                PRIMARY KEY (id),
    CONSTRAINT fk_slides_content_item  FOREIGN KEY (content_item_id) REFERENCES content_items (id) ON DELETE CASCADE,
    CONSTRAINT ck_slides_type          CHECK (slide_type IN (
        'problema', 'objetivos', 'quiz_diagnostico', 'quiz_avaliativo',
        'quiz_aval', 'conteudo', 'resumo'
    ))
);

-- ---------------------------------------------------------------------------
-- 6a. SLIDE TEXT BLOCKS
-- ---------------------------------------------------------------------------
-- Covers the single-string payload fields found across multiple slide types:
--   tipo=problema  -> "conteudo"
--   tipo=conteudo  -> "paragrafo" or "conteudo"  (same semantic)
--   tipo=resumo    -> "conteudo"
-- These all carry a single prose body, so one table handles all three.
-- ---------------------------------------------------------------------------

CREATE TABLE slide_text_blocks (
    id          INT  NOT NULL AUTO_INCREMENT,
    slide_id    INT  NOT NULL,
    body        BLOB    NOT NULL,

    CONSTRAINT pk_slide_text_blocks         PRIMARY KEY (id),
    CONSTRAINT uq_slide_text_blocks_slide   UNIQUE   (slide_id),    -- 1-to-1
    CONSTRAINT fk_slide_text_blocks_slide   FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- 6b. SLIDE OBJECTIVES  (tipo=objetivos)
-- ---------------------------------------------------------------------------
-- original "objetivos" array of strings
-- ---------------------------------------------------------------------------

CREATE TABLE slide_objectives (
    id          INT  NOT NULL AUTO_INCREMENT,
    slide_id    INT  NOT NULL,
    sort_order  INT  NOT NULL,
    body        BLOB    NOT NULL,

    CONSTRAINT pk_slide_objectives  PRIMARY KEY (id),
    CONSTRAINT fk_slide_objectives  FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- 6c. SLIDE BULLET LISTS  (tipo=conteudo with topicos/pontos/topicos arrays)
-- ---------------------------------------------------------------------------
-- Several conteudo slides carry an array of bullet strings under various
-- keys ("topicos", "pontos", "topicos"). They are all the same structure.
-- ---------------------------------------------------------------------------

CREATE TABLE slide_bullets (
    id          INT  NOT NULL AUTO_INCREMENT,
    slide_id    INT  NOT NULL,
    sort_order  INT  NOT NULL,
    body        BLOB    NOT NULL,

    CONSTRAINT pk_slide_bullets PRIMARY KEY (id),
    CONSTRAINT fk_slide_bullets FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- 6d. SLIDE SUBTITLES  (tipo=conteudo optional "subtitulo" field)
-- ---------------------------------------------------------------------------
-- Kept separate to avoid a nullable VARCHAR polluting the main slides table.
-- ---------------------------------------------------------------------------

CREATE TABLE slide_subtitles (
    id          INT          NOT NULL AUTO_INCREMENT,
    slide_id    INT          NOT NULL,
    subtitle    VARCHAR(1000)  NOT NULL,

    CONSTRAINT pk_slide_subtitles       PRIMARY KEY (id),
    CONSTRAINT uq_slide_subtitles_slide UNIQUE      (slide_id),
    CONSTRAINT fk_slide_subtitles_slide FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 7. QUIZZES  (quiz_diagnostico | quiz_avaliativo | quiz_aval)
-- ---------------------------------------------------------------------------
-- A quiz belongs to exactly one slide. The slide_type column on slides already
-- distinguishes diagnostic from evaluative quizzes, so no redundant type column
-- is needed here.
-- ---------------------------------------------------------------------------

CREATE TABLE quizzes (
    id          INT  NOT NULL AUTO_INCREMENT,
    slide_id    INT  NOT NULL,

    CONSTRAINT pk_quizzes       PRIMARY KEY (id),
    CONSTRAINT uq_quizzes_slide UNIQUE      (slide_id),     -- 1-to-1
    CONSTRAINT fk_quizzes_slide FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 8. QUESTIONS
-- ---------------------------------------------------------------------------
-- Source: slides[quiz_*].perguntas[]
-- "resposta" is a 0-based index into the alternatives array -> stored as
-- INT to preserve the original type (it was always an integer).
-- ---------------------------------------------------------------------------

CREATE TABLE questions (
    id          INT  NOT NULL AUTO_INCREMENT,
    quiz_id     INT  NOT NULL,
    sort_order  INT  NOT NULL,
    body        BLOB    NOT NULL,   -- original "pergunta"
    answer      INT  NOT NULL,   -- original "resposta" (0-based index)

    CONSTRAINT pk_questions PRIMARY KEY (id),
    CONSTRAINT fk_questions FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 9. ALTERNATIVES
-- ---------------------------------------------------------------------------
-- Source: questions[].alternativas[]
-- Each alternative is a plain string stored with its position index.
-- The correct alternative is identified by questions.answer (0-based).
-- ---------------------------------------------------------------------------

CREATE TABLE alternatives (
    id          INT  NOT NULL AUTO_INCREMENT,
    question_id INT  NOT NULL,
    position    INT  NOT NULL,   -- 0-based, matches questions.answer
    body        BLOB    NOT NULL,   -- original string value

    CONSTRAINT pk_alternatives          PRIMARY KEY (id),
    CONSTRAINT fk_alternatives_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
);


-- ---------------------------------------------------------------------------
-- 10. USER PROGRESS (course level)
-- ---------------------------------------------------------------------------
-- Source: progress.{user_id}.{course_external_key}.lastAccessed
-- One row per (user, course) pair.
-- ---------------------------------------------------------------------------

CREATE TABLE user_course_progress (
    id              INT  NOT NULL AUTO_INCREMENT,
    user_id         INT  NOT NULL,
    course_id       INT  NOT NULL,
    last_accessed   INT,     -- Unix epoch (seconds)

    CONSTRAINT pk_user_course_progress  PRIMARY KEY (id),
    CONSTRAINT uq_user_course_progress  UNIQUE      (user_id, course_id),
    CONSTRAINT fk_ucp_user              FOREIGN KEY (user_id)   REFERENCES users   (id),
    CONSTRAINT fk_ucp_course            FOREIGN KEY (course_id) REFERENCES courses (id)
);


-- ---------------------------------------------------------------------------
-- 11. USER PROGRESS (content item level)
-- ---------------------------------------------------------------------------
-- Source: progress.{user_id}.{course_external_key}.items.{item_sort_order}
-- completed is stored as INT(1) (Oracle has no native BOOLEAN).
-- score is a raw numeric value (e.g. 40, 80) - unit unclear from source,
-- kept as-is.
-- ---------------------------------------------------------------------------

CREATE TABLE user_item_progress (
    id                      INT      NOT NULL AUTO_INCREMENT,
    user_course_progress_id INT      NOT NULL,
    content_item_id         INT      NOT NULL,
    last_access             INT,     -- Unix epoch (seconds)
    completed               TINYINT(1)   DEFAULT 0   NOT NULL,
    score                   INT      DEFAULT 0   NOT NULL,

    CONSTRAINT pk_user_item_progress        PRIMARY KEY (id),
    CONSTRAINT uq_user_item_progress        UNIQUE      (user_course_progress_id, content_item_id),
    CONSTRAINT fk_uip_user_course_progress  FOREIGN KEY (user_course_progress_id)
                                            REFERENCES user_course_progress (id) ON DELETE CASCADE,
    CONSTRAINT fk_uip_content_item          FOREIGN KEY (content_item_id)
                                            REFERENCES content_items (id),
    CONSTRAINT ck_uip_completed             CHECK       (completed IN (0, 1))
);


-- =============================================================================
-- INDEXES
-- Covering the most common query patterns:
--   - courses by creator
--   - content items by course
--   - slides by content item
--   - questions by quiz
--   - progress lookups by user
-- =============================================================================

CREATE INDEX idx_courses_created_by         ON courses                  (created_by);
CREATE INDEX idx_content_items_course       ON content_items            (course_id);
CREATE INDEX idx_slides_content_item        ON slides                   (content_item_id);
CREATE INDEX idx_questions_quiz             ON questions                (quiz_id);
CREATE INDEX idx_alternatives_question      ON alternatives             (question_id);
CREATE INDEX idx_ucp_user                   ON user_course_progress     (user_id);
CREATE INDEX idx_ucp_course                 ON user_course_progress     (course_id);
CREATE INDEX idx_uip_user_course_progress   ON user_item_progress       (user_course_progress_id);


-- =============================================================================
-- DESIGN DECISIONS & JUSTIFICATIONS
-- =============================================================================
--
-- 1. SURROGATE vs NATURAL PKs
--    courses: the JSON key "course_1746914259" is preserved in external_key
--    (UNIQUE NOT NULL) so existing client code can still look up by it, while
--    the numeric surrogate PK is used for all FK relationships (cheaper joins,
--    smaller indexes, immutable even if the key naming convention changes).
--
-- 2. POLYMORPHIC SLIDES
--    Rather than one wide table with many NULLable columns (anti-pattern), or
--    a full EAV model (hard to query), the chosen approach uses a single slides
--    table for shared metadata and dedicated child tables for each structural
--    variant. The slide_type CHECK constraint enforces the domain at the DB level.
--
-- 3. QUIZ UNIFICATION
--    "quiz_diagnostico", "quiz_avaliativo" and "quiz_aval" share the exact same
--    internal structure (perguntas -> alternativas -> resposta). Separating them
--    into three tables would duplicate schema with no benefit. The distinction is
--    already captured by slides.slide_type.
--
-- 4. ALTERNATIVES AS A CHILD TABLE
--    The original "alternativas" was an ordered array of strings. Storing them
--    in a child table with a position column preserves order without serialisation
--    and lets queries retrieve any individual option without parsing.
--
-- 5. answer (questions.answer) AS INDEX
--    The original "resposta" was a 0-based integer index into the alternatives
--    array. Keeping it as a INT index (rather than an FK) matches the source
--    type exactly (int stays int) and avoids a chicken-and-egg problem during
--    inserts (alternatives must exist before the FK could be set).
--    An application-level or trigger-based constraint can validate the range.
--
-- 6. BLOB for text fields
--    Slide and question content can be arbitrarily long (full lecture text).
--    Using BLOB avoids the 4000-byte VARCHAR limit in Oracle.
--
-- 7. TIMESTAMPS
--    created_at is stored as VARCHAR because the source data uses a Brazilian
--    locale date string ("DD/MM/YYYY HH24:MI:SS") with no timezone info.
--    Converting it would require knowing the original timezone. All other
--    timestamps are Unix epoch INTs matching the source.
--
-- 8. BOOLEAN simulation
--    Oracle does not have a BOOLEAN column type. INT(1) with CHECK (0,1)
--    is the idiomatic Oracle approach and preserves the original int semantics.
--
-- 9. CASCADE DELETE strategy
--    All child entities (objectives, topics, content items, slides, quizzes,
--    questions, alternatives, progress items) cascade-delete with their parent.
--    user_course_progress does NOT cascade-delete when a course is deleted,
--    to preserve audit history - this is an intentional policy choice.
--    Adjust ON DELETE behavior to match business requirements.
--
-- =============================================================================