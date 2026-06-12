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
import logging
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
    "de forma clara e didática.\n\n"
    "PRINCÍPIOS PEDAGÓGICOS (docs/PEDAGOGY.md):\n"
    "- Arco narrativo: cada Bloco abre com uma PROBLEMATIZAÇÃO (situação-problema concreta "
    "que gera necessidade de aprender) e FECHA com um Resumo do bloco que RETOMA e RESOLVE "
    "explicitamente essa mesma situação. O conteúdo no meio constrói a ponte entre os dois.\n"
    "- Objetivos observáveis: use verbos de ação mensuráveis (Bloom: identificar, explicar, "
    "aplicar, analisar). Evite 'entender'/'saber' (não observáveis).\n"
    "- Conteúdo autocontido, progressivo (do concreto ao abstrato), com exemplos.\n"
    "- QUALIDADE DE QUESTÕES (vale para diagnóstico e avaliativo):\n"
    "  • exatamente UMA alternativa correta; enunciado claro e sem ambiguidade;\n"
    "  • distratores plausíveis (erros comuns reais), nunca absurdos ou redundantes;\n"
    "  • NÃO use 'todas as anteriores' / 'nenhuma das anteriores';\n"
    "  • evite negações no enunciado (e se usar, destaque); alternativas de tamanho similar;\n"
    "  • a posição da resposta correta deve variar (não concentre no índice 0);\n"
    "  • diagnóstico cobre PRÉ-REQUISITOS + conceitos-alvo em dificuldade crescente;\n"
    "  • avaliativo mede os OBJETIVOS do bloco em nível de APLICAÇÃO (não memorização)."
)


def _extract_json(text):
    """Tolerant JSON parse for free-form Block output (strips code fences + truncation)."""
    if isinstance(text, (dict, list)):
        return text
    if not text or not str(text).strip():
        return {}
    s = str(text).strip()
    # strip markdown code fences
    s = re.sub(r"^```(?:json)?\s*|\s*```$", "", s.strip())
    try:
        return json.loads(s)
    except json.JSONDecodeError:
        # try to recover a truncated JSON object: find the outermost { } and parse
        start = s.find("{")
        if start != -1:
            depth, end = 0, -1
            for i, ch in enumerate(s[start:], start):
                if ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        end = i + 1
                        break
            if end != -1:
                try:
                    return json.loads(s[start:end])
                except json.JSONDecodeError:
                    pass
        return {}


class AuthoringAgent:
    """The Authoring Agent for one Educator (on their key)."""

    REGEN_APPROACHES = [
        "exemplos do mundo real", "passo a passo guiado", "analogias do cotidiano",
        "perguntas socráticas", "estudo de caso",
    ]

    # Layout dispositions tried on regeneration (#7): each approach also changes how the
    # slide's sections are arranged, so the learner sees a genuinely different presentation
    # (not just new words). Names match runtime_service.SECTION_VARIANTS, which applies them.
    APPROACH_LAYOUT = {
        "exemplos do mundo real": "visual",   # imagem em destaque, exemplo guia
        "passo a passo guiado": "topicos",    # pontos-chave primeiro (a sequência)
        "analogias do cotidiano": "enxuto",   # texto curto + aprofundamento lateral
        "perguntas socráticas": "revisao",    # callouts/perguntas no topo
        "estudo de caso": "padrao",
    }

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
        """AGNO does not raise on provider errors — it returns a run with status=error and
        the message as text. Extract the REAL cause (not always the key), log it, and map it
        to a precise HTTP error so the educator knows what to fix."""
        if "error" not in str(getattr(res, "status", "")).lower():
            return
        # gather whatever error text AGNO exposes
        detail = ""
        for attr in ("error", "error_message"):
            v = getattr(res, attr, None)
            if v:
                detail = str(v); break
        if not detail and isinstance(getattr(res, "content", None), str):
            detail = res.content
        logging.getLogger("authoring_agent").warning("AGNO run error: %s", (detail or "")[:600])
        low = detail.lower()
        if any(k in low for k in ("api key", "apikey", "authentication", "invalid_api_key",
                                  "incorrect api key", "unauthorized", "401")):
            raise HTTPException(status_code=400, detail="Chave de IA inválida. Atualize sua chave no Perfil.")
        if any(k in low for k in ("model", "does not exist", "not found", "404")):
            raise HTTPException(status_code=400,
                detail=f"Modelo de IA indisponível para sua chave — verifique o modelo no Perfil. ({detail[:160]})")
        if any(k in low for k in ("rate limit", "429", "quota", "insufficient_quota", "billing")):
            raise HTTPException(status_code=429,
                detail="Limite/quota da OpenAI atingido. Verifique seu saldo/limites e tente novamente.")
        raise HTTPException(status_code=502, detail=f"Falha na IA: {detail[:240] or 'erro desconhecido'}")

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
            "Com base no contexto educacional a seguir, proponha UM objetivo GERAL e de 3 a 5 "
            "objetivos ESPECÍFICOS de aprendizagem.\n"
            "REGRAS: cada objetivo começa com um verbo de ação observável (identificar, explicar, "
            "aplicar, analisar, comparar, calcular...). NÃO use 'entender', 'saber' ou 'conhecer'. "
            "Cada específico deve ser avaliável por uma questão. O geral resume a competência do todo.\n\n"
            f"Contexto:\n{context}"
        )
        out: ObjectivesOut = await self._run_schema(prompt, ObjectivesOut)
        return out.model_dump()

    async def derive_summary(self, context: str, objectives: str = "") -> dict:
        """Derive the Summary topics — each becomes a Block (Curation Gate)."""
        prompt = (
            "Com base no contexto e nos objetivos, proponha os TÓPICOS da trilha — cada tópico "
            "vira um Bloco de microaprendizagem. Gere de 4 a 8 tópicos.\n"
            "REGRAS: ordene em sequência de aprendizagem (pré-requisitos antes dos dependentes; "
            "do concreto/fundamental ao avançado). Cada tópico é autocontido e cobre uma ideia "
            "central. Os tópicos juntos devem cobrir todos os objetivos, sem sobreposição.\n\n"
            f"Contexto:\n{context}\n\nObjetivos:\n{objectives}"
        )
        out: TopicsOut = await self._run_schema(prompt, TopicsOut)
        return {"topics": [{"id": i + 1, "title": t.title, "depth": t.depth} for i, t in enumerate(out.topics)]}

    async def generate_block(self, topic_title: str, objectives, context: str = "") -> dict:
        """Generate ONE Block (full stage sequence) for a topic (ADR-0010). Free-form
        JSON (large, variable) parsed tolerantly. Retries up to 3× on parse failure."""
        prompt = f"""
        Gere um BLOCO de microaprendizagem sobre o tópico: "{topic_title}".
        Objetivos de aprendizagem: {objectives}
        Contexto adicional: {context}

        Responda APENAS com JSON puro (sem markdown, sem ```json) nesta estrutura:
        {{
          "problematizacao": {{"titulo": "...", "conteudo": "situação-problema concreta"}},
          "objetivos": {{"titulo": "Objetivos", "objetivos": ["...", "..."]}},
          "diagnostico": {{"titulo": "Quiz diagnóstico", "perguntas": [
              {{"pergunta": "...", "alternativas": ["a","b","c","d"], "resposta": 0}}
          ]}},
          "conteudo": [{{"titulo": "...", "paragrafo": "explicação ENXUTA: 1 parágrafo curto e direto", "topicos": ["ponto-chave 1", "ponto-chave 2"], "callouts": [
              {{"kind": "revise", "titulo": "Revise conceitos importantes", "detalhe": "1-2 parágrafos retomando o conceito-base com clareza", "itens": ["pergunta curta de revisão", "outra"]}},
              {{"kind": "aprofunde", "titulo": "Aprofunde seu conhecimento", "detalhe": "2-3 parágrafos que estendem o tema com exemplo concreto, analogia ou passo a passo — o conteúdo denso vive AQUI", "itens": ["ideia que estende o tema", "outra"]}}
          ]}}],
          "block_recap": {{"titulo": "Resumo pré-prova", "conteudo": "..."}},
          "avaliativo": {{"titulo": "Quiz avaliativo", "perguntas": [
              {{"pergunta": "...", "alternativas": ["a","b","c","d"], "resposta": 0}}
          ]}},
          "block_summary": {{"titulo": "Resumo do bloco", "conteudo": "resumo pós-prova"}}
        }}

        REGRAS DE ESTRUTURA (lâmina LEVE, profundidade nos callouts):
        - "diagnostico.perguntas": 5 a 8 questões (cobre pré-requisitos + conceitos-alvo).
        - "conteudo": 3 a 5 páginas auto-contidas, em progressão (do concreto ao abstrato).
        - CADA lâmina é ENXUTA e escaneável. Em "paragrafo" escreva APENAS 1 parágrafo CURTO
          (≈40–90 palavras) que entrega a ideia central de forma direta. NÃO encha a lâmina de
          texto — o aluno deve absorver rápido. PROIBIDO paredes de texto na lâmina principal.
        - "topicos": 2 a 4 bullets curtos com os pontos-chave da página.
        - A PROFUNDIDADE vai para os "callouts" (que o aluno abre sob demanda numa barra lateral):
          CADA página inclui 2 callouts — um "revise" e um "aprofunde". Cada callout tem:
          • "detalhe": o texto EXPANDIDO (parágrafos) — é AQUI que mora o conteúdo denso, exemplos,
            analogias e o passo a passo. "aprofunde" é o mais longo (2-3 parágrafos).
          • "itens": 2 itens curtos (uma linha cada) — gatilhos/perguntas.
        - "avaliativo.perguntas": EXATAMENTE 10 questões de aplicação (não memorização literal).
        - "resposta" é o índice (0-based) da alternativa correta.
        - NÃO use blocos de código markdown. Apenas o objeto JSON completo.

        REGRAS DE ARCO NARRATIVO:
        - "problematizacao": situação-problema concreta e específica que torne o tópico necessário.
        - "block_summary": RETOME explicitamente a situação da problematização e mostre como o
          conteúdo a resolve — feche o arco que você abriu.

        REGRAS DE QUALIDADE DAS QUESTÕES:
        - exatamente UMA correta; 4 alternativas; distratores plausíveis (erros comuns reais).
        - PROIBIDO "todas as anteriores" / "nenhuma das anteriores".
        - VARIE a posição da resposta correta entre as questões.
        """
        for attempt in range(3):
            result = _extract_json(await self._run_text(prompt))
            if isinstance(result, dict) and result.get("conteudo"):
                return result
            if attempt < 2:
                logging.getLogger("authoring_agent").warning(
                    "generate_block attempt %d returned invalid JSON for '%s', retrying",
                    attempt + 1, topic_title)
        return result  # return last attempt (even if invalid) so caller can give specific error

    def _pick_approach(self, tried, preferred):
        """Pick a not-yet-failed Approach — affinity-first (#13), else next unused, else cycle."""
        tried = tried or []
        affinity_picks = [a for a in (preferred or []) if a in self.REGEN_APPROACHES and a not in tried]
        remaining = [a for a in self.REGEN_APPROACHES if a not in tried]
        if affinity_picks:
            return affinity_picks[0]
        if remaining:
            return remaining[0]
        return self.REGEN_APPROACHES[len(tried) % len(self.REGEN_APPROACHES)]

    async def regenerate_block(self, topic_title: str, objectives, tried, preferred=None, prior=None) -> dict:
        """Re-work a Block for a Learner who failed (ADR-0007) in the **sanfona** model:
        seed from the prior artifact (`prior` — the Base Version or last snapshot) and
        EXPAND it, adding new explanatory laminas with a not-yet-failed Approach while
        preserving every existing one. `preferred` is the learner's Approach Affinity (#13).
        Returns {approach, block}. Falls back to from-scratch only when no `prior` is given."""
        tried = tried or []
        approach = self._pick_approach(tried, preferred)
        if prior:
            block = await self._regenerate_sanfona(topic_title, objectives, approach, tried, prior)
            block = self._enforce_sanfona(block, prior)
        else:
            context = (
                f"Reformule usando a abordagem pedagógica: '{approach}'. NÃO repita estas abordagens já "
                f"tentadas e que falharam: {tried}. Mantenha o objetivo, mude enquadramento e exemplos."
            )
            block = await self.generate_block(topic_title, objectives, context)
        # Stamp the layout disposition for this approach (#7) so the new version also looks
        # different — the runtime applies it as the section order of each content lamina.
        if isinstance(block, dict):
            block["layout_variant"] = self.APPROACH_LAYOUT.get(approach, "padrao")
        return {"approach": approach, "block": block}

    async def _regenerate_sanfona(self, topic_title, objectives, approach, tried, prior) -> dict:
        """Expand the prior artifact: keep all existing content laminas, ADD new ones via a
        different Approach, and produce a fresh Evaluative (CONTEXT.md Regeneração/Sanfona)."""
        prior_json = json.dumps({
            "problematizacao": prior.get("problematizacao"),
            "conteudo": prior.get("conteudo"),
            "block_recap": prior.get("block_recap"),
            "block_summary": prior.get("block_summary"),
        }, ensure_ascii=False)[:9000]
        prompt = f"""
        O aluno NÃO passou no quiz avaliativo do bloco sobre "{topic_title}".
        Objetivos: {objectives}
        Abaixo está o CONTEÚDO ATUAL do bloco (JSON). Reformule no MODO SANFONA.

        REGRAS SANFONA (obrigatórias):
        - NUNCA remova lâminas existentes — mantenha TODAS as páginas de "conteudo" atuais.
        - ADICIONE novas páginas de "conteudo" usando a abordagem '{approach}', explicando os
          mesmos objetivos de outra forma (novos exemplos/enquadramentos / nova disposição).
        - NÃO repita estas abordagens já tentadas e que falharam: {tried}.
        - O resultado DEVE ter MAIS páginas de "conteudo" que o original (as antigas + as novas).
        - NÃO altere a "problematizacao" (ela é fixa).
        - LÂMINA LEVE: cada página (inclusive as novas) tem "paragrafo" ENXUTO — 1 parágrafo
          CURTO (≈40–90 palavras), direto e escaneável. A profundidade NÃO vai na lâmina.
        - A PROFUNDIDADE vai nos "callouts": cada página tem 2 callouts (um "revise" e um
          "aprofunde"); cada callout traz "detalhe" (o texto expandido, parágrafos com exemplo/
          analogia/passo a passo — "aprofunde" é o mais longo) e "itens" (2 gatilhos curtos).
          Mantenha os callouts das páginas existentes e crie para as novas.
        - "topicos": 2 a 4 pontos-chave curtos.
        - Gere um "avaliativo" NOVO com EXATAMENTE 10 questões (conjunto diferente) medindo os
          mesmos objetivos em nível de aplicação.
        - Atualize "block_recap" e "block_summary" para refletir o conteúdo expandido.

        CONTEÚDO ATUAL:
        {prior_json}

        Responda APENAS com JSON puro nesta estrutura (sem markdown):
        {{
          "problematizacao": {{"titulo":"...","conteudo":"..."}},
          "objetivos": {{"titulo":"Objetivos","objetivos":["..."]}},
          "conteudo": [{{"titulo":"...","paragrafo":"1 parágrafo curto e direto","topicos":["ponto 1","ponto 2"],"callouts":[
              {{"kind":"revise","titulo":"Revise conceitos importantes","detalhe":"1-2 parágrafos","itens":["...","..."]}},
              {{"kind":"aprofunde","titulo":"Aprofunde seu conhecimento","detalhe":"2-3 parágrafos com exemplo/analogia","itens":["...","..."]}}]}}],
          "block_recap": {{"titulo":"...","conteudo":"..."}},
          "avaliativo": {{"titulo":"Quiz avaliativo","perguntas":[
              {{"pergunta":"...","alternativas":["a","b","c","d"],"resposta":0}}]}},
          "block_summary": {{"titulo":"...","conteudo":"..."}}
        }}
        Qualidade das questões: exatamente UMA correta; 4 alternativas; distratores plausíveis;
        VARIE a posição da correta; PROIBIDO 'todas/nenhuma das anteriores'.
        """
        return _extract_json(await self._run_text(prompt))

    @staticmethod
    def _enforce_sanfona(block, prior):
        """Hard guarantee of the accordion invariant regardless of model behavior: never drop
        laminas, and keep the fixed problematização. If the model returned fewer (or no) pages
        than the prior, prepend the prior pages so nothing the learner saw is removed."""
        if not isinstance(block, dict):
            block = {}
        prior_pages = prior.get("conteudo") or []
        new_pages = block.get("conteudo") or []
        if len(new_pages) < len(prior_pages):
            block["conteudo"] = prior_pages + new_pages
        if prior.get("problematizacao"):
            block["problematizacao"] = prior["problematizacao"]
        # carry over stages the model may have omitted so the snapshot stays self-contained
        for k in ("objetivos", "diagnostico", "block_recap", "block_summary"):
            if not block.get(k) and prior.get(k):
                block[k] = prior[k]
        return block


def educator_agent(user: dict = Depends(require_role("educator"))) -> "AuthoringAgent":
    """FastAPI dependency: the authenticated Educator's Authoring Agent (their key)."""
    return AuthoringAgent.for_educator(user["id"])
