# Bring-your-own API key per user; multi-provider (OpenAI-first); model selectable

---
Status: accepted
Supersedes: the provider/model choice of ADR-0002 (Groq + fixed Llama-3.3-70B)
---

ADR-0002 ran inference on a **single shared** Llama-3.3-70B via **Groq**, with one server-side key. We are replacing that with **bring-your-own-key (BYO)**: **each user supplies their own API key and chooses the model** used to generate content. This applies to **both Educators and Learners**.

This reverses the provider/model half of ADR-0002 (uv + Agno are kept).

## Decisions

> **AMENDMENT (supersedes the per-Learner-key cost model below):** **Only the Educator owns a key. Learners supply NO API key.** *All* LLM work — initial authoring, **runtime Regeneration**, and the **macro** — runs on the **Educator's key**. The Learner experience requires zero key configuration and incurs zero cost. The "Whose key pays" table and "BYO key, per user" below are revised accordingly: BYO is **per *Educator***, not per every user.

- **BYO key, per Educator.** Each Educator stores their own provider credential; there is no shared platform key, and Learners have no key.
- **Multi-provider behind a thin abstraction**, with the credential modeled as **`(provider, model, key)`**. **OpenAI is the only provider enabled at launch** (the model selector lists OpenAI models); Groq/Anthropic can be turned on later without rewriting Agent logic. We are already swapping the Groq client, so paying for the abstraction now avoids a second rip-and-replace.
- **Whose key pays which work** (the cost model): **the Educator's key pays for everything** — initial authoring, runtime Regeneration (even though a Learner triggers it), and the macro Agent. The Educator who owns the Class/Path bears its generation cost.
- **No silent fallback.** If the Educator's key is missing or invalid, the dependent action **blocks with a clear message** ("configure your OpenAI key") — never a hidden platform-key fallback. A Learner is never asked for a key; if the Educator's key fails at runtime, the regeneration surfaces an Educator-facing error/alert, not a Learner key prompt.

## Considered Options

- **BYO + multi-provider, OpenAI-first (chosen).** Distributes inference cost to the consumer, lets users pick model/quality, and keeps provider lock-in low. The `(provider, model, key)` contract is born correct.
- **Keep one shared Groq key (ADR-0002).** Rejected: the platform eats all inference cost and dictates the model; contradicts the explicit BYO requirement.
- **OpenAI-only, no abstraction.** Rejected: we are replacing the client anyway; a thin provider seam costs almost nothing now and saves the next migration.

## Consequences

- **Reverses ADR-0002's provider/model.** `llm_service.py` (Groq client, hard-coded `llama-3.3-70b-versatile`) is replaced by a provider-abstracted client keyed by `(provider, model, key)`.
- **Security surface: per-user API keys at rest.** Keys must be encrypted, never logged, never returned to the client in full. This is a new, serious requirement on the (now relational) user store.
- **Cost attribution is explicit and auditable** per the key-routing table above; the **Attempt**/run records should note which key principal paid, for transparency.
- **Availability now depends on the end user's key/quota.** A Learner with an exhausted quota cannot regenerate; the blocking message and the Educator's live briefing surface this rather than failing silently.
- **Model variance across users:** two Learners may regenerate with different models/quality. Acceptable under BYO; the Educator's Base Version (their own key/model) remains the common, curated floor.
