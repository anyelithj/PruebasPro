"""Señal de respaldo «idioma_distinto»: ¿la corrección (frase_corregida) quedó en otro idioma que el pedido?

Solo se mira la frase corregida (las explicaciones van en español por diseño). La detección de idioma falla en textos cortos,
nombres propios, préstamos y mezclas → la señal es conservadora: ante la duda, NO se activa el respaldo.
1. Escritura (fiable aun en textos cortos): chino y ruso — el alumno escribió en caracteres chinos / cirílico y la corrección los perdió
   (si escribió en pinyin o transliterado no se juzga); idiomas latinos — aparecen caracteres chinos o cirílicos que el alumno no escribió.
2. Entre idiomas de alfabeto latino: solo con ≥ MIN_WORDS palabras y ≥ MIN_LETTERS letras, confianza ≥ MIN_CONFIDENCE (marcadores o
   langdetect, nunca el valor por defecto) y si el texto del alumno NO estaba ya en ese otro idioma (caso «no entendí el tema»: mantenerlo
   no es un fallo del modelo).
[Patrón]: Specification | [Principio]: Fail Safe (la duda no dispara el respaldo) | [Paradigma]: función pura.
"""

from src.shared.domain.language_detect import CJK, CYRILLIC, detect_language
from src.shared.domain.text_norm import words

MIN_WORDS = 4
MIN_LETTERS = 20
MIN_CONFIDENCE = 0.8
_SCRIPT = {"zh": CJK, "ru": CYRILLIC}


def in_other_language(original: str, corrected: str, requested: str) -> bool:
    """True solo si hay evidencia clara de que `corrected` no está en `requested`. Función pura."""
    if not corrected.strip():
        return False
    if requested in _SCRIPT:
        script = _SCRIPT[requested]
        return bool(script.search(original)) and not script.search(corrected)
    if any(s.search(corrected) and not s.search(original) for s in _SCRIPT.values()):
        return True
    if (
        len(words(corrected)) < MIN_WORDS
        or sum(c.isalpha() for c in corrected) < MIN_LETTERS
    ):
        return False
    found = detect_language(corrected)
    if (
        found.method not in ("markers", "langdetect")
        or found.confidence < MIN_CONFIDENCE
        or found.language == requested
    ):
        return False
    return detect_language(original).language != found.language
