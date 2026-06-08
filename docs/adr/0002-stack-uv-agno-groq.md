# Tech stack: uv + Agno + Llama-3.3-70B via Groq

---
Status: accepted for uv + Agno; **provider/model choice superseded by ADR-0011** (Groq/fixed-Llama replaced by per-user BYO key + multi-provider, OpenAI-first); agent topology revised by ADR-0005 then ADR-0008
---

> **Amendment (ADR-0005):** the "**two Agents** (Authoring, Runtime)" framing below is **revised**. Once Profile assignment and the regeneration trigger became fully deterministic (ADR-0003/0004), the Runtime Agent collapsed into a deterministic **Runtime Orchestrator** (no LLM). The system now builds **one Agent** (Authoring) on Agno; the stack choices (uv, Agno, Groq) are unchanged.

MentorIA is a Python project. We manage dependencies and the virtualenv with **uv** (lockfile + fast resolver), build the two Agents (Authoring, Runtime) on the **Agno** multi-agent framework, and run inference on **Llama-3.3-70B-Versatile served by Groq**. The framework is model-agnostic, so the provider can be swapped without rewriting agent logic.

## Considered Options

- **Framework — Agno (chosen)** over LangGraph and a custom loop. Agno is lightweight, fast, model-agnostic, and has first-class tool/skill and memory support — a good fit for our "few fat agents" principle. LangGraph models the gated/looping control flow (Curation Gate, bounded Regeneration) more explicitly but is heavier and more verbose; a fully custom loop maximizes control at the cost of building tool-calling, retries, and structured output ourselves.
- **Model/provider — Llama-3.3-70B via Groq** over hosted GPT/Claude. Open-source model, low cost, and very fast inference. Trade-off: weaker than frontier closed models on hard reasoning, mitigated by the human Curation Gate at authoring time.
- **Dependency manager — uv** over Poetry/pip-tools. Single fast tool for env + lockfile.

## Consequences

- Agentic control flow that Agno does not express natively (Curation Gate halts, bounded Regeneration loop with notify/cap thresholds) is enforced in our own orchestration code around the agents.
- Provider lock-in is low (model-agnostic framework), but Groq-specific rate/limits and the exact `llama-3.3-70b-versatile` model id are assumptions; revisit if quality is insufficient.
- Deterministic work (Dashboard aggregation, log collection, CRUD) deliberately does **not** go through Agno or any LLM — see CONTEXT.md "Monitoring is not an Agent".
