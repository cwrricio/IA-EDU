# Auth: JWT with token-derived identity, hashed passwords, server-side role/ownership enforcement

---
Status: accepted
---

The current auth is not a security mechanism: `login_service` compares **plaintext passwords**, login returns the user object with **no token/session**, and every protected endpoint trusts a **`user_id` supplied in the request body** — so any caller can act as any user. Roles (admin/student/teacher) exist but are **never enforced**. With per-user **BYO API keys** (ADR-0011) about to live on the user record, this is untenable.

## Decisions

- **Passwords hashed with argon2** (bcrypt acceptable). The `database.json` "123" plaintext values are re-hashed on import.
- **Stateless JWT** carrying the user id and **role** claim. Short-lived access token + refresh token for real logout/revocation.
- **Identity comes from the token, never the request body.** This single change closes the impersonation hole; `user_id` body params are removed.
- **Server-side authorization**: role enforcement (Educator authors/edits Paths; Learner only consumes; admin manages) **plus ownership checks** (a Learner reads only their own progress/Attempts; an Educator only their own Classes/Paths).
- **BYO API keys encrypted at rest**, decrypted only in-memory to call the provider, never logged, never returned to the client.

## Considered Options

- **JWT, token-derived identity (chosen).** Lightweight and standard for an SPA + API in Docker; no server session store. Revocation handled via short expiry + refresh.
- **Server-side sessions (cookie + session table).** Easier revocation, but adds state/infra we don't need at this scale.
- **Keep the current scheme.** Rejected outright — it is an open impersonation vulnerability with plaintext credentials.

## Consequences

- **`users` table:** `password_hash`, `role` (educator/learner/admin), timestamps; the plaintext `password` field is gone.
- **`user_api_keys` table:** `(user_id, provider, model, encrypted_key)` — the ADR-0011 BYO credentials, encrypted.
- **All endpoints** derive the principal from the JWT and enforce role/ownership; the `user_id`-in-body pattern across `progress`/`content` controllers is removed.
- **Roles realigned to the domain** (Educator/Learner) while keeping `admin`; the legacy `student`/`teacher` values map to `learner`/`educator` on import.
