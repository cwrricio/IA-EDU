"""Authoring Agent — the micro Agent (ADR-0002/0005/0008) realized on AGNO.

One "fat" Agent that owns content *production* for a Path: analyze a Source, propose
Objectives, derive the Summary (topics), and generate/regenerate Blocks. Built
per-Educator on their OpenAI key (ADR-0011) — Learners supply no key. Deterministic
work (banding, routing, aggregation) never comes here (CONTEXT.md "Agent" litmus test).

AGNO usage: Agent(model=OpenAIChat(id, api_key), output_schema=<Pydantic>); `await
agent.arun(prompt)` returns a RunOutput whose `.content` is the typed schema instance
(or text when no schema). The framework is model-agnostic, so the provider can be
swapped without touching this logic.
"""
import json
import re

from fastapi import Depends, HTTPException
from pydantic import BaseModel, Field

from agno.agent import Agent
from agno.models.openai import OpenAIChat

from services.auth import require_role


# --- structured outputs (Curation Gate stages) ---
class Objective(BaseModel):
    id: str = Field(description="identificador curto, ex '1'")
    text: str


class ObjectivesOut(BaseModel):
    general: str = Field(description="o objetivo geral da trilha")
    specific: list[Objective]


class Topic(BaseModel):
    title: str
    depth: int = Field(default=3, description="profundidade 1-5")


class TopicsOut(BaseModel):
    topics: list[Topic]


_INSTRUCTIONS = (
    "Você é o agente de autoria do MentorIA, um assistente pedagógico que AUMENTA o "
    "professor (nunca decide pedagogia sozinho). Responda sempre em português do Brasil, "
    "de forma clara e didática."
)


def _extract_json(text):
    """Tolerant JSON parse for free-form Block output (strips code fences)."""
    if isinstance(text, (dict, list)):
        return text
    if not text or not str(text).strip():
        return {}
    s = str(text).strip()
    try:
        return json.loads(s)
    except json.JSONDecodeError:
        s = re.sub(r"^```(?:json)?\s*|\s*```$", "", s.strip())
        try:
            return json.loads(s)
        except json.JSONDecodeError:
            return {}


class AuthoringAgent:
    """The Authoring Agent for one Educator (on their key)."""

    REGEN_APPROACHES = [
        "exemplos do mundo real", "passo a passo guiado", "analogias do cotidiano",
        "perguntas socráticas", "estudo de caso",
    ]

    def __init__(self, api_key: str, model: str = None):
        if not api_key:
            raise HTTPException(status_code=400, detail="Nenhuma chave de IA configurada. Configure sua chave OpenAI no Perfil.")
        self.api_key = api_key
        self.model = model or "gpt-4o"

    @classmethod
    def for_educator(cls, user_id: int) -> "AuthoringAgent":
        from services.keys_service import get_active_key

        cred = get_active_key(user_id)
        if not cred:
            raise HTTPException(status_code=400, detail="Nenhuma chave de IA configurada. Configure sua chave OpenAI no Perfil.")
        return cls(cred["api_key"], cred["model"])

    def _agent(self, output_schema=None) -> Agent:
        return Agent(
            model=OpenAIChat(id=self.model, api_key=self.api_key),
            instructions=_INSTRUCTIONS,
            output_schema=output_schema,
            markdown=False,
        )

    @staticmethod
    def _check(res):
        """AGNO does not raise on provider errors (bad key, etc.) — it returns a run
        with status=error and the message as text. Surface that as a clean 400."""
        if "error" in str(getattr(res, "status", "")).lower():
            raise HTTPException(status_code=400, detail="Não foi possível usar a IA. Verifique sua chave OpenAI no Perfil.")

    async def _run_text(self, prompt: str) -> str:
        res = await self._agent().arun(prompt)
        self._check(res)
        return (res.content or "").strip() if isinstance(res.content, str) else str(res.content)

    async def _run_schema(self, prompt: str, schema):
        res = await self._agent(output_schema=schema).arun(prompt)
        self._check(res)
        if not isinstance(res.content, schema):
            raise HTTPException(status_code=502, detail="A IA não retornou um resultado válido. Tente novamente.")
        return res.content  # typed instance

    # --- Skills ---

    async def analyze_source(self, document_text: str) -> str:
        """Analyze an uploaded Source: key topics, objectives, teaching approaches."""
        prompt = (
            "Analise este material educacional e extraia, de forma concisa, os principais "
            "tópicos, objetivos de aprendizagem e abordagens de ensino recomendadas.\n\n"
            f"Material:\n{document_text[:12000]}"
        )
        return await self._run_text(prompt)

    async def propose_objectives(self, context: str) -> dict:
        """Propose learning objectives (Curation Gate — educator edits/approves)."""
        prompt = (
            "Com base no contexto educacional a seguir, proponha um objetivo GERAL e de 3 a 5 "
            f"objetivos ESPECÍFICOS de aprendizagem.\n\nContexto:\n{context}"
        )
        out: ObjectivesOut = await self._run_schema(prompt, ObjectivesOut)
        return out.model_dump()

    async def derive_summary(self, context: str, objectives: str = "") -> dict:
        """Derive the Summary topics — each becomes a Block (Curation Gate)."""
        prompt = (
            "Com base no contexto e nos objetivos, proponha os TÓPICOS da trilha — cada tópico "
            "vira um Bloco de microaprendizagem. Gere de 4 a 8 tópicos coerentes e ordenados.\n\n"
            f"Contexto:\n{context}\n\nObjetivos:\n{objectives}"
        )
        out: TopicsOut = await self._run_schema(prompt, TopicsOut)
        return {"topics": [{"id": i + 1, "title": t.title, "depth": t.depth} for i, t in enumerate(out.topics)]}

    async def generate_block(self, topic_title: str, objectives, context: str = "") -> dict:
        """Generate ONE Block (full stage sequence) for a topic (ADR-0010). Free-form
        JSON (large, variable) parsed tolerantly — the persist layer reads the dict."""
        prompt = f"""
        Gere um BLOCO de microaprendizagem sobre o tópico: "{topic_title}".
        Objetivos de aprendizagem: {objectives}
        Contexto adicional: {context}

        Responda APENAS com JSON puro nesta estrutura:
        {{
          "problematizacao": {{"titulo": "...", "conteudo": "uma situação-problema que engaja"}},
          "objetivos": {{"titulo": "Objetivos", "objetivos": ["...", "..."]}},
          "diagnostico": {{"titulo": "Quiz diagnóstico", "perguntas": [
              {{"pergunta": "...", "alternativas": ["a","b","c","d"], "resposta": 0}}
          ]}},
          "conteudo": [{{"titulo": "...", "paragrafo": "..."}}],
          "block_recap": {{"titulo": "Resumo pré-prova", "conteudo": "..."}},
          "avaliativo": {{"titulo": "Quiz avaliativo", "perguntas": [
              {{"pergunta": "...", "alternativas": ["a","b","c","d"], "resposta": 0}}
          ]}},
          "block_summary": {{"titulo": "Resumo do bloco", "conteudo": "resumo pós-prova"}}
        }}

        REGRAS:
        - "diagnostico.perguntas": ENTRE 20 e 30 questões (nunca menos que 20).
        - "conteudo": 3 a 6 páginas auto-contidas.
        - "avaliativo.perguntas": EXATAMENTE 10 questões.
        - "resposta" é o índice (0-based) da alternativa correta.
        - NÃO use blocos de código markdown. Apenas o objeto JSON.
        """
        return _extract_json(await self._run_text(prompt))

    async def regenerate_block(self, topic_title: str, objectives, tried, preferred=None) -> dict:
        """Re-work a Block for a Learner who failed (ADR-0007): pick a not-yet-tried
        Approach (sanfona/diversify) and generate a fresh Block. `preferred` is the
        learner's macro-derived Approach Affinity (#13) — when one of those hasn't been
        tried yet, prefer it. Returns {approach, block}."""
        tried = tried or []
        preferred = preferred or []
        # Affinity-first: a preferred approach the learner hasn't failed on yet
        affinity_picks = [a for a in preferred if a in self.REGEN_APPROACHES and a not in tried]
        remaining = [a for a in self.REGEN_APPROACHES if a not in tried]
        if affinity_picks:
            approach = affinity_picks[0]
        elif remaining:
            approach = remaining[0]
        else:
            approach = self.REGEN_APPROACHES[len(tried) % len(self.REGEN_APPROACHES)]
        context = (
            f"Reformule usando a abordagem pedagógica: '{approach}'. NÃO repita estas abordagens já "
            f"tentadas e que falharam: {tried}. Mantenha o objetivo, mude enquadramento e exemplos."
        )
        block = await self.generate_block(topic_title, objectives, context)
        return {"approach": approach, "block": block}


def educator_agent(user: dict = Depends(require_role("educator"))) -> "AuthoringAgent":
    """FastAPI dependency: the authenticated Educator's Authoring Agent (their key)."""
    return AuthoringAgent.for_educator(user["id"])
