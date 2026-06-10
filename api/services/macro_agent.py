"""Macro Agent (#13/#14/#15) — the second AGNO Agent. Cross-learner synthesis:
generates educator briefings for struggling learners, and clusters approach
descriptions into semantic themes. Always runs on the Educator's key (ADR-0011).
Deterministic work (affinity tallying, run-state) stays in macro_service.py."""
from fastapi import Depends, HTTPException
from pydantic import BaseModel

from agno.agent import Agent
from agno.models.openai import OpenAIChat

from services.auth import require_role

_INSTRUCTIONS = (
    "Você é o Agente Macro do MentorIA, responsável por análise pedagógica cruzada. "
    "Seu papel é AUXILIAR o professor com insights sintéticos — nunca tomar decisões pedagógicas. "
    "Responda em português do Brasil, de forma concisa e acionável."
)


class ClusterOut(BaseModel):
    clusters: list[dict]  # [{label: str, members: [str]}]


class MacroAgent:
    """Cross-learner synthesis agent on the educator's key."""

    def __init__(self, api_key: str, model: str = None):
        if not api_key:
            raise HTTPException(status_code=400, detail="Nenhuma chave de IA configurada.")
        self.api_key = api_key
        self.model = model or "gpt-4o"

    @classmethod
    def for_educator(cls, user_id: int) -> "MacroAgent":
        from services.keys_service import get_active_key
        cred = get_active_key(user_id)
        if not cred:
            raise HTTPException(status_code=400, detail="Nenhuma chave de IA configurada.")
        return cls(cred["api_key"], cred["model"])

    def _agent(self) -> Agent:
        return Agent(
            model=OpenAIChat(id=self.model, api_key=self.api_key),
            instructions=_INSTRUCTIONS,
            markdown=False,
        )

    @staticmethod
    def _check(res):
        if "error" in str(getattr(res, "status", "")).lower():
            raise HTTPException(status_code=400, detail="Erro na IA do agente macro. Verifique sua chave.")

    async def generate_briefing(self, learner_email: str, block_title: str,
                                attempts: list[dict], affinity: dict | None = None) -> str:
        """Generate a concise educator briefing for a struggling learner."""
        aff_text = ""
        if affinity:
            aff_text = (
                f"\nHistórico de afinidade: preferidas={affinity.get('preferred', [])}, "
                f"evitar={affinity.get('avoided', [])}."
            )
        prompt = (
            f"O aluno {learner_email} está travado no bloco '{block_title}'.\n"
            f"Tentativas: {len(attempts)} ciclos. Abordagens usadas: "
            f"{[a.get('approach_description') for a in attempts if a.get('approach_description')]}.\n"
            f"{aff_text}\n"
            "Gere um briefing de 2–3 frases para o professor: o que está acontecendo e o que fazer."
        )
        res = await self._agent().arun(prompt)
        self._check(res)
        return (res.content or "").strip() if isinstance(res.content, str) else str(res.content)

    async def cluster_approaches(self, approaches: list[str]) -> list[dict]:
        """Cluster a list of approach descriptions into semantic themes.
        Returns [{label, members: [approach_description]}]."""
        if not approaches:
            return []
        prompt = (
            "Agrupe as seguintes abordagens pedagógicas em clusters temáticos. "
            "Responda APENAS com JSON: [{\"label\": \"nome-curto\", \"members\": [\"abordagem1\", ...]}].\n\n"
            f"Abordagens: {approaches}"
        )
        from services.authoring_agent import _extract_json
        res = await self._agent().arun(prompt)
        self._check(res)
        data = _extract_json(res.content if hasattr(res, "content") else res)
        return data if isinstance(data, list) else []


def macro_agent(user: dict = Depends(require_role("educator"))) -> "MacroAgent":
    """FastAPI dependency: the authenticated Educator's Macro Agent."""
    return MacroAgent.for_educator(user["id"])
