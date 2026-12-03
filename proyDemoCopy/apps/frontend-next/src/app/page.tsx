import "./landing.css";
import { catalogSummary, publishedByGroup } from "@/lib/courses-api"; // [Facade · 2026-11-19]: cursos publicados por idioma (conteo + carrusel)
import { organizationJsonLd } from "@/lib/seo";
import { PreferencesProvider } from "@/components/layout/PreferencesProvider"; // [Provider]: tema + idioma también en la landing
import { PublicNavbar } from "@/components/layout/PublicNavbar"; // [Navbar público compartido]: landing + login + registro | [Principio]: DRY
import { SEOHead } from "@/components/shared/SEOHead";
import { CtaFooter } from "@/components/landing/CtaFooter";
import { FaqSection } from "@/components/landing/FaqSection";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LanguagesGrid } from "@/components/landing/LanguagesGrid";
import { LevelsMcer } from "@/components/landing/LevelsMcer";
import { LocalAiPrivacy } from "@/components/landing/LocalAiPrivacy";
import { Pricing } from "@/components/landing/Pricing";
import { getDictionary } from "@aula/shared-i18n";
import { getLocale } from "@/lib/i18n-server";
// [Landing /]: página pública traducida (ES/EN) compuesta por secciones (Sprint 7.13): hero, cómo funciona, idiomas, niveles MCER, IA, planes, FAQ y CTA (2026-11-20: diseño docs/aula_de_idiomas…landing_page) | [Patrón]: Composite + Template + Data-driven rendering (textos desde el diccionario) | [Principio]: SRP (una sección por componente) + DRY + OCP | [Tecnología]: React Server Component (HTML completo en servidor → SEO)
// [SEO]: JSON-LD EducationalOrganization + ItemList de Course + FAQPage · [Rendimiento]: sin JS de cliente salvo el navbar; datos en paralelo

// `async` (RSC): lee la cookie de idioma → la página se genera ya traducida
export default async function Home() {
  // `Promise.all` (ES2015): idioma, cursos por idioma y cifras por nivel en paralelo (nunca lanzan: fail-soft por dentro)
  const locale = await getLocale();
  const [byGroup, summary] = await Promise.all([publishedByGroup(), catalogSummary()]); // [2026-11-19]: + cifras del catálogo (niveles)
  const d = getDictionary(locale);
  const l = d.landing; // Alias de la sección landing
  const n = d.publicNav;
  // [FAQ · 2026-11-20]: las 5 preguntas del diseño (diccionario ES/EN); el resto vive en el Centro de ayuda (enlace «Ver todas» → /ayuda/faq, BD)
  const faqItems = l.faqFallback;

  return (
    <PreferencesProvider initialLocale={locale}>
      <SEOHead jsonLd={organizationJsonLd()} />
      {/* [Fuera de .landing-root]: los estilos propios de la landing (.btn, button) no alteran el navbar compartido */}
      <PublicNavbar />
      {/* `id="main-content"`: destino del enlace «Saltar al contenido» del layout raíz (WCAG 2.4.1) */}
      <main id="main-content" tabIndex={-1} className="landing-root outline-none">
        <Hero l={l} n={n} />
        {/* [Orden · 2026-11-20 · diseño docs/aula_de_idiomas…landing_page]: cómo funciona → idiomas → niveles MCER → privacidad → planes → FAQ → CTA (sin «Características» ni «Roles») */}
        <HowItWorks l={l} />
        <LanguagesGrid l={l} locale={locale} byGroup={byGroup} />
        <LevelsMcer l={l} locale={locale} byLevel={summary?.byLevel} />
        <LocalAiPrivacy l={l} />
        <Pricing l={l} />
        <FaqSection l={l} faqs={faqItems} />
        <CtaFooter l={l} n={n} />
      </main>
    </PreferencesProvider>
  );
}
