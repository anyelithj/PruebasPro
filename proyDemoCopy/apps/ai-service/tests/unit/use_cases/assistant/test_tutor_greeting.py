"""[2026-11-24]: un saludo («hello») se responde sin LLM → no inventa temas («tu familia») ni «Mejor así»."""
from src.modules.assistant.infrastructure.agents.tutor_agent import _GREETING_REPLY, _greeting_word


def test_greeting_word_detects_plain_greetings() -> None:
    assert _greeting_word("hello") == "Hello"
    assert _greeting_word("¡Hola!") == "Hola"
    assert _greeting_word("gracias") is None  # charla corta, pero no saludo
    assert _greeting_word("hello, I want to practice the past simple") is None  # trae tema → al LLM


def test_greeting_reply_has_no_invented_topic() -> None:
    text = _GREETING_REPLY.format(word="Hello", lang="inglés")
    assert "familia" not in text and "Mejor así" not in text
