"""Tests karaoke palabra a palabra (2026-11-22): fracción 0–1 de cada palabra visible dentro de su línea.

[Patrón]: AAA · función pura (sin modelo ni audio).
"""

from src.modules.alignment.domain.text_matching import align, word_fractions
from src.modules.speech.domain.interfaces.speech_to_text import WordStamp


def stamps(*items: tuple[str, float, float]) -> tuple[WordStamp, ...]:
    return tuple(WordStamp(*i) for i in items)


def test_palabras_reconocidas_toman_su_marca_relativa_a_la_linea():
    heard = stamps(("Hello,", 1.0, 1.5), ("my", 1.5, 2.0), ("friend", 2.0, 3.0))
    lines = ["Hello, my friend"]
    spans = word_fractions(lines, heard, align(lines, heard))
    assert spans == [[(0.0, 0.25), (0.25, 0.5), (0.5, 1.0)]]


def test_palabra_no_reconocida_ocupa_el_hueco_entre_vecinas():
    heard = stamps(("one", 0.0, 1.0), ("three", 3.0, 4.0))
    lines = ["one two three"]
    (spans,) = word_fractions(lines, heard, align(lines, heard))
    assert spans[1] == (0.25, 0.75)  # «two» llena el hueco 1.0–3.0 s de una línea de 4 s
    assert [a for a, _ in spans] == sorted(a for a, _ in spans)  # Monótono


def test_linea_sin_tiempos_devuelve_none():
    lines = ["nadie la canta"]
    assert word_fractions(lines, (), align(lines, ())) == [None]
