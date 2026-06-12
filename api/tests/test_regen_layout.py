"""Regeneration variety (#7) + callout depth (#5): a regenerated snapshot stamped with a
`layout_variant` is served with a different section disposition (layout.order) per content
lamina, and callout `detalhe` (expanded text) survives into the served stages."""
from services.runtime_service import _snapshot_to_stages, SECTION_VARIANTS
from services.authoring_agent import AuthoringAgent


def _snap(variant=None):
    s = {
        "problematizacao": {"titulo": "P", "conteudo": "..."},
        "objetivos": {"titulo": "O", "objetivos": ["a"]},
        "diagnostico": {"titulo": "D", "perguntas": []},
        "conteudo": [{
            "titulo": "C1", "paragrafo": "curto", "topicos": ["t1"],
            "callouts": [{"kind": "aprofunde", "titulo": "Aprofunde",
                          "detalhe": "parágrafo expandido", "itens": ["x"]}],
        }],
        "avaliativo": {"titulo": "A", "perguntas": []},
        "block_summary": {"titulo": "S", "conteudo": "..."},
    }
    if variant:
        s["layout_variant"] = variant
    return s


def test_variant_stamps_section_order_on_content_stages():
    stages = _snapshot_to_stages(_snap("visual"))
    content = [s for s in stages if s["stage_type"] == "conteudo"]
    assert content and content[0]["layout"] == {"order": SECTION_VARIANTS["visual"]}


def test_no_variant_leaves_default_order():
    stages = _snapshot_to_stages(_snap(None))
    content = [s for s in stages if s["stage_type"] == "conteudo"]
    assert "layout" not in content[0] or content[0].get("layout") is None


def test_callout_detalhe_survives_into_stages():
    stages = _snapshot_to_stages(_snap("topicos"))
    content = [s for s in stages if s["stage_type"] == "conteudo"][0]
    assert content["callouts"][0]["detalhe"] == "parágrafo expandido"


def test_every_approach_maps_to_a_known_variant():
    for approach in AuthoringAgent.REGEN_APPROACHES:
        variant = AuthoringAgent.APPROACH_LAYOUT.get(approach)
        assert variant in SECTION_VARIANTS
