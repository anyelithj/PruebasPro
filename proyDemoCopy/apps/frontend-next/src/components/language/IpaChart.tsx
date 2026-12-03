import { PhonemeCard } from "@/components/language/PhonemeCard"; // [2026-11-27]: tarjeta del sonido compartida con Recursos › Pronunciación
import { IPA_CHARTS, phonemeTopic } from "@/config/ipa-chart"; // [SSOT]: datos del alfabeto fonético (los siete idiomas)
import { languageLabel } from "@/lib/languages";
import type { Language } from "@/types/quiz";
import { phonemeHref } from "@/config/ipa-phoneme-details"; // [2026-10-27]: ruta del detalle del fonema (SSOT de la URL)
// [IpaChart · 2026-10-23]: «Alfabeto fonético (IPA)» en Recursos › Pronunciación — temas en píldoras (anclas) + por fonema: símbolo, ejemplo con audio UK/US, grafías y regla de cuándo se aplica · [2026-10-27]: cada tarjeta abre /resources/fonema (detalle ampliado)
// [Patrón]: Presentational (RSC; solo los botones de audio se hidratan) | [Principio]: SRP | [SEO + a11y]: <section> por tema con <h2>/<h3>, tabla semántica con <caption> y <th scope>, IPA con lang={ipaLang}

// [Props · 2026-11-25 · pedido del usuario «Gestión no lista todos los registros de Pronunciación»]: Gestión reutiliza el MISMO alfabeto
//   `hrefFor`: a dónde lleva cada tarjeta (estudiante → /resources/fonema · Gestión → /admin/curriculum/tema del fonema, donde se añaden fichas)
//   `counts`: fichas del docente (BD) por tema «/ʃ/ · chat» → badge «N fichas» en cada tarjeta | [Patrón]: Strategy (hrefFor) | [Principio]: DRY + OCP
// [2026-11-27 · pedido del usuario «las cards en francés tienen diferente diseño que las de inglés»]: `language` → MISMAS tarjetas para los siete idiomas
//   (antes solo inglés; el francés salía como tarjeta genérica de tema) | el interruptor UK/US solo existe en inglés
export interface IpaChartProps { language?: Language; hrefFor?: (topic: string, symbol: string) => string; counts?: Readonly<Record<string, number>> }

export function IpaChart({ language = "en", hrefFor = (_t, symbol) => phonemeHref(language, symbol), counts }: IpaChartProps = {}) {
  const chart = IPA_CHARTS[language];
  const total = chart.reduce((n, t) => n + t.phonemes.length, 0); // `reduce` (ES5): sonidos del alfabeto de ese idioma
  const name = languageLabel(language).toLowerCase();
  return (
    <section aria-labelledby="ipa-chart-title" className="surface space-y-4 p-4 sm:p-5">
      <header className="space-y-1">
        <h2 id="ipa-chart-title" className="title-section">Alfabeto fonético del {name} (IPA)</h2>
        <p className="text-muted-foreground">{language === "en" ? `Los ${total} sonidos del inglés agrupados por temas. Pulsa el altavoz para oír la palabra en acento británico (UK) o estadounidense (US) y lee cuándo se usa cada sonido.` : `${total} sonidos clave del ${name} agrupados por temas. Pulsa el altavoz para oír la palabra y lee cuándo se usa cada sonido.`}</p>
      </header>

      {/* [Temas en píldoras]: anclas a cada sección → navegación rápida con teclado y lector de pantalla */}
      <nav aria-label="Temas del alfabeto fonético" className="flex flex-wrap gap-1.5">
        {chart.map((t) => (
          <a key={t.id} href={`#${t.id}`} className="chip">
            {t.title} <span className="text-muted-foreground">({t.phonemes.length})</span>
          </a>
        ))}
      </nav>

      {chart.map((t) => (
        <section key={t.id} id={t.id} aria-labelledby={`${t.id}-h`} className="scroll-mt-20 space-y-2">
          <h3 id={`${t.id}-h`} className="title-card">{t.title}</h3>
          <p className="type-meta text-muted-foreground">{t.intro}</p>
          {/* [Tarjetas · 2026-10-25]: una tarjeta por fonema (/ɒ/ grande) con su tabla dentro: ejemplo con audio UK/US, grafías y regla de uso | [Responsive]: 1 → 2 → 3 columnas */}
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {/* [2026-11-27]: tarjeta común (PhonemeCard) → el alfabeto y las tarjetas de los registros de la BD se ven igual | [Principio]: DRY */}
            {t.phonemes.map((p) => (
              <PhonemeCard
                key={p.symbol}
                symbol={p.symbol}
                href={hrefFor(phonemeTopic(p), p.symbol)}
                label={`Ver el sonido /${p.symbol}/ (${p.example}): explicación, posición de la boca y más ejemplos`}
                // [Gestión]: fichas registradas en la BD para este fonema (0 → aún sin fichas: la tarjeta abre el tema para crearlas)
                tag={counts ? <span className={`badge ${counts[phonemeTopic(p)] ? "bg-tone-success-soft text-tone-success" : "bg-muted text-muted-foreground"}`}>{counts[phonemeTopic(p)] ?? 0} fichas</span> : t.title}
                language={language}
                example={p.example}
                exampleIpa={p.exampleIpa}
                spellings={p.spellings}
                ruleEs={p.ruleEs}
              />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
