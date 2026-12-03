"""Catálogos de idiomas para pruebas: deciden por configuración (no por código) en qué pares el LLM propio está «aprobado»."""

from collections.abc import Iterable, Mapping

from src.shared.domain.languages import (
    LANGUAGE_CODES,
    LanguageCatalog,
    LanguageProfile,
    OwnLlmStatus,
    Task,
)

CORRECTION_TASKS = (Task.CORRECCION_REDACCION, Task.CORRECCION_DIALOGO)


def catalog(approved: Mapping[str, Iterable[Task]] | None = None) -> LanguageCatalog:
    """Los 7 idiomas; solo los pares de `approved` quedan «aprobado» (el resto «sin_entrenar»)."""
    approved = approved or {}
    return LanguageCatalog(
        {
            c: LanguageProfile(
                c, {t: OwnLlmStatus.APROBADO for t in approved.get(c, ())}
            )
            for c in LANGUAGE_CODES
        }
    )


EN_APPROVED = catalog(
    {"en": CORRECTION_TASKS}
)  # Mecanismo del LLM propio como principal, probado con inglés
NONE_APPROVED = catalog()


def router(
    approved: Mapping[str, Iterable[Task]] | None = None,
    *,
    base: str = "base",
    own: str = "aula-corrector",
    table=None,
):
    """ModelRouter de prueba: tabla por defecto (principal = base, sin respaldos) y LLM propio solo en los pares de `approved`."""
    from src.modules.model_router.domain.router import (
        ModelRouter,
        RoutingTable,
    )  # Import local: evita ciclos al recolectar

    return ModelRouter(table or RoutingTable(), catalog(approved), base, own)
