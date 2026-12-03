"""Coincidencia aproximada entre las palabras transcritas y el texto de cada línea (Sprint 9.4, RF-119/RF-124).

[Patrón]: Funciones puras de dominio (sin I/O ni modelo).
[Principio]: SRP + determinístico — el mismo audio transcrito da siempre los mismos tiempos.
[Paradigma]: Funcional.
[Técnica]: `difflib.SequenceMatcher` (stdlib) alinea la secuencia de palabras del texto con la de faster-whisper;
cada palabra que coincide hereda su marca de tiempo y cada línea toma el inicio de su primera y el fin de su última palabra.
"""

from dataclasses import dataclass
from difflib import SequenceMatcher

from src.modules.speech.domain.interfaces.speech_to_text import WordStamp
from src.shared.domain.text_norm import words


@dataclass(frozen=True)
class LineTiming:
    index: int
    start: float | None  # None = ninguna palabra de la línea se reconoció en el audio
    end: float | None
    confidence: float  # Proporción de palabras de la línea encontradas en el audio (0–1)


def align(lines: list[str], stamps: tuple[WordStamp, ...]) -> list[LineTiming]:
    """Inicio y fin de cada línea a partir de las marcas por palabra. [Paradigma]: función pura."""
    # [Aplanado]: (línea, palabra normalizada) en orden de lectura → una sola secuencia comparable con la del audio
    text = [(i, w) for i, line in enumerate(lines) for w in words(line)]
    heard = [words(s.word)[0] if words(s.word) else "" for s in stamps]
    matcher = SequenceMatcher(a=[w for _, w in text], b=heard, autojunk=False)  # `autojunk=False`: no descarta palabras repetidas del estribillo
    hits: dict[int, list[WordStamp]] = {}
    for block in matcher.get_matching_blocks():  # Bloques de palabras idénticas y contiguas en ambas secuencias
        for k in range(block.size):
            hits.setdefault(text[block.a + k][0], []).append(stamps[block.b + k])
    out: list[LineTiming] = []
    for i, line in enumerate(lines):
        found, total = hits.get(i, []), len(words(line)) or 1
        out.append(
            LineTiming(
                index=i,
                start=found[0].start if found else None,
                end=found[-1].end if found else None,
                confidence=round(len(found) / total, 2),
            )
        )
    return _fill_gaps(out)


def _fill_gaps(timings: list[LineTiming]) -> list[LineTiming]:
    """Línea sin coincidencias → hueco entre la anterior y la siguiente (confianza 0: el editor la marca para revisar)."""
    out = list(timings)
    for k, t in enumerate(out):
        if t.start is not None:
            continue
        prev_end = next((x.end for x in reversed(out[:k]) if x.end is not None), None)
        next_start = next((x.start for x in out[k + 1 :] if x.start is not None), None)
        if prev_end is not None and next_start is not None and next_start > prev_end:
            out[k] = LineTiming(index=t.index, start=prev_end, end=next_start, confidence=0.0)
    return out


# ───── [Karaoke palabra a palabra · 2026-11-22] ─────
# [Decisión]: de las opciones open source (WhisperX, ELYSY, LRCLIB, AutoKaraoke) se adopta la técnica de WhisperX —marcas por palabra del
# reconocedor + alineación con la letra conocida— usando faster-whisper (MIT), el MISMO motor que WhisperX usa por dentro y que el servicio ya tiene
# → sin dependencias nuevas (torch/wav2vec2/Demucs no caben junto a Ollama en 8 GB). ponytail: si la precisión no basta, sustituir las marcas por
# la alineación forzada wav2vec2 de WhisperX (BSD-2) detrás del mismo puerto SpeechToText; la corrección manual del editor sigue mandando.

WordSpan = tuple[float, float]  # (inicio, fin) como FRACCIÓN 0–1 de la duración de la línea → si el docente mueve la línea, las palabras la siguen


def word_fractions(lines: list[str], stamps: tuple[WordStamp, ...], timings: list[LineTiming]) -> list[list[WordSpan] | None]:
    """Posición de cada palabra VISIBLE (`line.split()`) dentro de su línea. [Paradigma]: función pura.

    Palabras reconocidas → su marca real; no reconocidas → hueco entre vecinas repartido por letras. None = la línea no tiene inicio y fin.
    """
    tokens = [(i, k, (words(tok) or [""])[0]) for i, line in enumerate(lines) for k, tok in enumerate(line.split())]
    heard = [words(s.word)[0] if words(s.word) else "" for s in stamps]
    matcher = SequenceMatcher(a=[w for *_, w in tokens], b=heard, autojunk=False)
    hit: dict[tuple[int, int], WordStamp] = {}
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            i, j, _ = tokens[block.a + k]
            hit[(i, j)] = stamps[block.b + k]
    out: list[list[WordSpan] | None] = []
    for i, line in enumerate(lines):
        t = timings[i]
        toks = line.split()
        if t.start is None or t.end is None or t.end <= t.start or not toks:
            out.append(None)
            continue
        dur = t.end - t.start
        clamp = lambda x: min(max(x, 0.0), 1.0)  # noqa: E731 — acota a [0, 1]
        known: list[WordSpan | None] = [
            (clamp((s.start - t.start) / dur), clamp((s.end - t.start) / dur)) if (s := hit.get((i, j))) else None for j in range(len(toks))
        ]
        out.append(_interpolate(known, [len(x) for x in toks]))
    return out


def _interpolate(known: list[WordSpan | None], sizes: list[int]) -> list[WordSpan]:
    """Rellena las palabras sin marca: cada tramo sin datos ocupa el hueco entre sus vecinas, repartido por número de letras (monótono)."""
    res: list[WordSpan] = []
    j = 0
    while j < len(known):
        if known[j] is not None:
            a, b = known[j]  # type: ignore[misc]
            lo = res[-1][1] if res else 0.0
            res.append((max(a, lo), max(b, a, lo)))
            j += 1
            continue
        k = j
        while k < len(known) and known[k] is None:
            k += 1  # [j, k) = tramo sin marcas
        lo = res[-1][1] if res else 0.0
        hi = known[k][0] if k < len(known) else 1.0  # type: ignore[index]
        hi = max(hi, lo)
        total = sum(sizes[j:k]) or 1
        acc = lo
        for m in range(j, k):
            step = (hi - lo) * sizes[m] / total
            res.append((round(acc, 4), round(acc + step, 4)))
            acc += step
        j = k
    return [(round(a, 4), round(b, 4)) for a, b in res]
