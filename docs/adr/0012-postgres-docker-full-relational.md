# Full relational migration on PostgreSQL; whole project runs in Docker

---
Status: accepted
---

The live store is a single flat **`database.json`** rewritten **in full on every write** (`db_service.read_all`/`save_all`). The `mentoria.sql` schema is designed but **not in use**, and is written in **Oracle-flavored** SQL (BLOB, "Oracle has no BOOLEAN", VARCHAR-4000 notes) despite a "Target: MySQL 8+" header. This cannot support the adaptive runtime: unbounded Regeneration produces **many concurrent Attempt writes per Learner**, and whole-file rewrite means O(n) writes, lost updates, and corruption under concurrency.

## Decisions

- **Migrate fully to a relational database — PostgreSQL** (not Oracle, not MySQL). Postgres gives real concurrency and **JSONB**, which fits the **Attempt content snapshots** and the **emergent Approach** free-text/cluster data well.
- **The whole project runs in Docker** — API, frontend, and Postgres as composed services. Local dev and deploy go through containers.
- **`database.json` becomes a one-time import source**, not a runtime store. `db_service` is rewritten to talk to Postgres.
- **Schema is reviewed end-to-end** against (1) the current domain model in CONTEXT.md and (2) the actual `database.json` shape, and de-Oracled to idiomatic Postgres (`BOOLEAN`, `TEXT`, `GENERATED ... AS IDENTITY`/`BIGSERIAL`, `TIMESTAMPTZ`, `JSONB`).

## Considered Options

- **Postgres, full relational, Dockerized (chosen).** Concurrency-correct, JSONB for snapshots/emergent data, reproducible env.
- **Stay on JSON / defer.** Rejected: breaks the first class with two Learners regenerating at once — a correctness failure, not a scaling nicety.
- **MySQL or Oracle.** Rejected: Oracle is heavyweight/licensed and only an artifact of the old SQL's idioms; MySQL lacks Postgres's JSONB ergonomics for our snapshot/emergent-cluster needs.

## Consequences

- **`mentoria.sql` is rewritten** for Postgres and extended with the new domain (Learning Path, Block=content_item, Class, per-(Learner, Block) Profile, Attempt + run-state machine, Approach/Clustering Run, per-Learner Approach Affinity, per-user encrypted API keys). The Course→Path/Block migration owed since ADR-0009/0010 is paid here.
- **Security finding (deferred to the auth topic):** `database.json` stores **plaintext passwords** ("123"); the relational users table must store **hashed** passwords, and ADR-0011's per-user API keys must be **encrypted at rest**.
- **New ops surface:** `docker-compose` (API + web + Postgres), migrations tooling, and seed/import from `database.json`.
- **Concurrency model:** per-Attempt and per-run-state writes become row-level, transactional, and safe under the simultaneous-Learners load the adaptive runtime creates.
