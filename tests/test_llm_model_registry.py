from src.video_engine import llm_model_registry as registry


def test_story_model_router_selects_available_model_by_story_mode(monkeypatch):
    monkeypatch.setenv("OPENUNCENSORED_API_KEY", "test-key")
    monkeypatch.delenv("OPENUNCENSORED_MODEL", raising=False)
    registry._CATALOG_CACHE.update(
        at=__import__("time").time(),
        models=[
            {"id": "deepseek-v4.1-flash-1017-uncensored", "available": True},
            {"id": "kimi-k3.1-pro-uncensored", "available": True},
            {"id": "glm-5.3-flash-uncensored", "available": True},
        ],
    )

    assert registry.choose_openuncensored_story_model("real_story") == "deepseek-v4.1-flash-1017-uncensored"
    assert registry.choose_openuncensored_story_model("fantasy") == "kimi-k3.1-pro-uncensored"


def test_story_model_router_never_selects_unavailable_model(monkeypatch):
    monkeypatch.delenv("OPENUNCENSORED_MODEL", raising=False)
    registry._CATALOG_CACHE.update(
        at=__import__("time").time(),
        models=[{"id": "glm-5.3-flash-uncensored", "available": True}],
    )

    assert registry.choose_openuncensored_story_model("real_story") == "glm-5.3-flash-uncensored"


def test_live_catalog_maps_display_name_and_keeps_hosted_model_distinct():
    rows = registry._as_model_rows(
        {
            "data": [
                {
                    "id": "deepseek-v4.1-flash-1017-uncensored",
                    "available": True,
                    "input_modalities": ["text", "image"],
                },
                {"id": "example-text-model", "available": False, "input_modalities": ["text"]},
            ]
        }
    )

    assert rows[0]["name"] == "DeepSeek V4.1 Flash 1017 Uncensored"
    assert rows[0]["category"] == "vision-language"
    assert rows[0]["is_local"] is False
    assert rows[1]["available"] is False
