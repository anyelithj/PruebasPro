import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { SpeechSynthesisService } from '@core/audio/speech-synthesis.service';
import { ipaForAccent } from '@core/dictionary/dictionary.model';
import { fmt } from '@core/i18n/i18n.service';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { IpaLabelComponent } from '@shared/ui/atoms/ipa-label/ipa-label.component';
import { PronunciationButtonComponent } from '@shared/ui/molecules/pronunciation-button/pronunciation-button.component';
import { WordLookupComponent } from '@shared/ui/organisms/word-lookup/word-lookup.component';
import { SECTION_META, sentenceMode, type Example, type SectionType, type SectionWithExamples, type TopicDetail } from '../../domain/models/grammar';
import { IpaLookupCache } from '@features/vocabulary/application/ipa-lookup.cache'; // [2026-11-23]: IPA + traducción de los ejemplos que no las traen guardadas
import { ipaFor, LookupInputSchema } from '@features/vocabulary/domain/models/vocabulary';
import { GrammarSectionComponent } from './grammar-section.component';
// [GrammarCardComponent · Presentacional · Sprint 10.11 · RF-133/RF-134 · rediseño 2026-11-19]: ficha completa con el diseño de docs/12_actividades_ficha_de_gramática
// 1) Cabecera: competencia MCER + título + resumen y «uso» como descriptor · 2) Foco pedagógico (errores comunes) · 3) Fórmula canónica
// 4) Estructuras afirmativa / negativa / interrogativa en tarjetas · 5) Notas · 6) Corpus: TODOS los ejemplos en una tabla (modalidad, oración, IPA, traducción, audio)
// [Datos]: solo lo que trae la ficha de la BD (secciones y ejemplos); un bloque sin datos no se pinta → nada quemado
// [Patrón]: Presentational Component + Composition + Lookup Table (SECTION_META) | [Principio]: SRP + DRY (visor y vista previa del editor usan la misma ficha) | [Paradigma]: Declarativo + Reactivo (signals `computed`)
// [A11y]: un <h2> y <h3> por bloque, tabla con <th scope>, icono + texto (el color nunca va solo), `lang` del idioma en las oraciones

// [STRUCTURE_SIGN]: símbolo de cada estructura (como el diseño: + · – · ?) | `Readonly<Partial<Record>>` (TS)
const STRUCTURE_SIGN: Readonly<Partial<Record<SectionType, string>>> = { formula: '+', negative: '–', interrogative: '?' };

export interface GrammarSheetLabels {
  competence: string;
  focus: string;
  canonical: string;
  structures: string;
  affirmative: string;
  corpus: string;
  corpusLead: string;
  columns: { mode: string; sentence: string; ipa: string; translation: string; audio: string; actions: string };
  copy: string; // «Copiar» (columna Acciones)
}

@Component({
  selector: 'aula-grammar-card',
  imports: [GrammarSectionComponent, IconComponent, IpaLabelComponent, PronunciationButtonComponent, WordLookupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = topic();
    @let lang = t.language ?? 'en';
    @let lb = labels();
    <article class="space-y-5">
      <!-- 1+2) Cabecera (competencia, título, uso) y foco pedagógico L1 AL LADO (plantilla 12: 2/3 + 1/3 en escritorio, apilados en móvil) -->
      <div [class]="byType().common_errors.length ? 'grid gap-4 lg:grid-cols-[2fr_1fr]' : 'grid gap-4'">
        <header class="surface space-y-3 p-5">
          <p class="flex flex-wrap items-center gap-2">
            <span class="badge bg-tone-brand-soft text-tone-brand"><aula-icon name="graduation-cap" /> {{ lb.competence }} {{ t.levels.join(' · ') }}</span>
            <span class="type-meta text-muted-foreground">{{ languageName() }}</span>
          </p>
          <h2 class="title-page" [attr.lang]="t.language">{{ t.title }}</h2>
          @if (t.summary) {
            <p class="text-muted-foreground">{{ t.summary }}</p>
          }
          @for (s of byType().usage; track s.id) {
            <p class="leading-relaxed">{{ s.body }}</p>
          }
        </header>

        @for (s of byType().common_errors; track s.id) {
          <section class="space-y-3 rounded-2xl border border-tone-warning-line bg-tone-warning-soft p-5" [attr.aria-labelledby]="'focus-' + s.id">
            <h3 [id]="'focus-' + s.id" class="title-overline flex items-center gap-2 text-tone-warning"><aula-icon name="triangle-alert" /> {{ lb.focus }}{{ s.title ? ' · ' + s.title : '' }}</h3>
            @if (s.body) {
              <p class="text-sm leading-relaxed">{{ s.body }}</p>
            }
            @if (s.examples.length) {
              <ul class="space-y-2">
                @for (ex of s.examples; track ex.id) {
                  <li class="rounded-xl bg-card px-3 py-2 text-sm" [attr.lang]="lang">“{{ ex.text }}”
                    @if (showTranslation() && ex.translation) {
                      <span class="block text-muted-foreground" lang="es">→ {{ ex.translation }}</span>
                    }
                  </li>
                }
              </ul>
            }
          </section>
        }
      </div>

      <!-- [2026-11-26 · pedido del usuario «quítele esta parte»]: sin el bloque «Fórmula canónica» (terminal); la fórmula se ve en cada estructura -->

      <!-- 4) Estructuras: afirmativa (+) · negativa (–) · interrogativa (?) con su patrón y el primer ejemplo -->
      @if (structures().length) {
        <section [attr.aria-label]="lb.structures" class="grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-4">
          @for (s of structures(); track s.id) {
            <div class="flex flex-col gap-2 rounded-2xl border bg-card p-4" [class]="tone(s.type)">
              <h3 class="flex items-center gap-2 font-bold">
                <span aria-hidden class="grid size-7 place-items-center rounded-full bg-muted font-mono">{{ sign(s.type) }}</span>
                {{ s.type === 'formula' ? lb.affirmative : s.title || sectionLabels()[s.type] }}
              </h3>
              @if (s.body) {
                <p class="rounded-lg bg-muted px-3 py-2 font-mono text-sm font-semibold">{{ s.body }}</p>
              }
              @if (s.examples[0]; as ex) {
                <p class="italic" [attr.lang]="lang">“{{ ex.text }}”</p>
                @if (showTranslation() && ex.translation) {
                  <p class="text-sm text-muted-foreground" lang="es">→ {{ ex.translation }}</p>
                }
              }
            </div>
          }
        </section>
      }

      <!-- 5) Notas: misma sección de siempre (icono + tono) -->
      @for (s of byType().note; track s.id) {
        <aula-grammar-section [section]="s" [language]="lang" [typeLabel]="sectionLabels()[s.type]" [showTranslation]="showTranslation()" [listenLabel]="listenLabel()" [unreviewedLabel]="unreviewedLabel()" />
      }

      <!-- 6) Corpus: todos los ejemplos en una tabla con modalidad, IPA, traducción y audio | overflow-x-auto → responsive -->
      @if (corpus().length) {
        <section class="surface overflow-hidden" aria-labelledby="corpus-title">
          <div class="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
            <aula-icon name="message-circle" class="text-primary" />
            <h3 id="corpus-title" class="title-section">{{ lb.corpus }}</h3>
            <p class="type-meta w-full text-muted-foreground">{{ corpusLead() }}</p>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-muted/50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" class="px-4 py-2">{{ lb.columns.mode }}</th>
                  <th scope="col" class="px-4 py-2">{{ lb.columns.sentence }}</th>
                  <th scope="col" class="px-4 py-2">{{ lb.columns.ipa }}</th>
                  @if (showTranslation()) {
                    <th scope="col" class="px-4 py-2">{{ lb.columns.translation }}</th>
                  }
                  <th scope="col" class="px-4 py-2">{{ lb.columns.audio }}</th>
                  <th scope="col" class="px-4 py-2 text-right">{{ lb.columns.actions }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of corpus(); track row.ex.id) {
                  <tr class="border-b border-border align-top last:border-0">
                    <td class="whitespace-nowrap px-4 py-3">
                      <span class="badge" [class]="badgeTone(row.type)">{{ row.mode }}</span>
                    </td>
                    <td class="min-w-60 px-4 py-3 font-medium"><aula-word-lookup [text]="row.ex.text" [language]="lang" /></td>
                    <td class="min-w-48 px-4 py-3 font-mono text-xs">
                      <!-- IPA guardada; si falta, la del diccionario compartido (IpaLookupCache) → no queda «—» si el servicio responde -->
                      <aula-ipa-label [ipa]="ipa(row.ex) || filled()[row.ex.id]?.ipa || null" [language]="lang" />
                      <!-- Editor: aviso de IPA/traducción automáticos sin revisar (estudiantes: etiqueta vacía → no se muestra) -->
                      @if (!row.ex.reviewed && unreviewedLabel()) {
                        <span class="mt-0.5 block font-sans text-[11px] text-muted-foreground">◌ {{ unreviewedLabel() }}</span>
                      }
                    </td>
                    @if (showTranslation()) {
                      <td class="min-w-48 px-4 py-3 text-muted-foreground" lang="es">{{ row.ex.translation || filled()[row.ex.id]?.translation || '—' }}</td>
                    }
                    <td class="px-4 py-3"><aula-pronunciation-button [text]="row.ex.text" [language]="lang" [label]="listenLabel()" /></td>
                    <td class="px-4 py-3 text-right">
                      <!-- [Acciones · diseño 12]: copiar la oración (Clipboard API) -->
                      <button type="button" class="btn btn-ghost btn-sm size-8 p-0" [attr.aria-label]="lb.copy + ': ' + row.ex.text" [title]="lb.copy" (click)="copy(row.ex)">
                        <aula-icon [name]="copied() === row.ex.id ? 'check' : 'copy'" />
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </article>
  `,
})
export class GrammarCardComponent {
  private readonly speech = inject(SpeechSynthesisService); // Acento UK/US elegido (interruptor de la página)
  readonly topic = input.required<TopicDetail>();
  readonly languageName = input('');
  readonly sectionLabels = input.required<Record<SectionType, string>>();
  readonly labels = input.required<GrammarSheetLabels>(); // [2026-11-19]: rótulos de la ficha (i18n)
  readonly showTranslation = input(true);
  readonly listenLabel = input('Escuchar el ejemplo');
  readonly unreviewedLabel = input('');

  // [byType]: secciones agrupadas por tipo, en su orden | `computed` (Angular signals): se recalcula solo si cambia la ficha
  protected readonly byType = computed(() => {
    const out = { usage: [], formula: [], negative: [], interrogative: [], note: [], common_errors: [] } as Record<SectionType, SectionWithExamples[]>;
    for (const s of this.topic().sections) out[s.type].push(s);
    return out;
  });
  // [structures]: afirmativa → negativa → interrogativa (las que existan)
  protected readonly structures = computed(() => {
    const b = this.byType();
    return [...b.formula, ...b.negative, ...b.interrogative];
  });
  // [corpus]: todos los ejemplos (menos los de errores comunes, que ya van en el foco) con su modalidad
  protected readonly corpus = computed(() =>
    this.topic()
      .sections.filter((s) => s.type !== 'common_errors')
      // [2026-11-23 · diseño 12]: la modalidad sale de la ORACIÓN (Afirmativa · Negativa · Interrogativa), nunca «Uso»/«Nota» (nombre de la sección donde se guardó)
      .flatMap((s) =>
        s.examples.map((ex) => {
          const type: SectionType = s.type === 'negative' || s.type === 'interrogative' ? s.type : sentenceMode(ex.text);
          return { ex, type, mode: type === 'formula' ? this.labels().affirmative : this.sectionLabels()[type] };
        }),
      ),
  );
  protected readonly corpusLead = computed(() => fmt(this.labels().corpusLead, { n: this.corpus().length }));

  // [filled · 2026-11-23]: id del ejemplo → IPA y traducción calculadas (ejemplos guardados sin ellas mostraban «—») | `signal` (Angular)
  private readonly lookups = inject(IpaLookupCache, { optional: true }); // `optional`: sin el proveedor (pruebas) → se queda «—»
  protected readonly filled = signal<Record<string, { ipa: string | null; translation: string | null }>>({});
  protected readonly copied = signal<string | null>(null);

  constructor() {
    // `effect` (Angular): cada ejemplo sin IPA o sin traducción → UNA consulta cacheada (IpaLookupCache: cola + circuito) | `onCleanup`: descarta si cambió la ficha
    effect((onCleanup) => {
      const lang = this.topic().language ?? 'en';
      const accent = this.speech.accent();
      const missing = this.corpus().filter((r) => !this.ipa(r.ex) || !r.ex.translation);
      const lookups = this.lookups;
      if (!lookups || !missing.length) return;
      let stale = false;
      onCleanup(() => (stale = true));
      for (const { ex } of missing) {
        const input = LookupInputSchema.safeParse({ text: ex.text, language: lang }); // Zod: idioma soportado y texto válido
        if (!input.success) continue;
        void lookups.get(input.data).then((r) => {
          if (stale || !r) return;
          const value = { ipa: ipaFor(lang, accent, r.result), translation: r.result.translation.translation || null };
          this.filled.update((m) => ({ ...m, [ex.id]: value }));
        });
      }
    });
  }

  // [copy]: `navigator.clipboard.writeText` (Web API, contexto seguro); sin permiso → se ignora
  protected copy(ex: Example): void {
    void navigator.clipboard
      ?.writeText(ex.text)
      .then(() => {
        this.copied.set(ex.id);
        setTimeout(() => this.copied.set(null), 1500); // `setTimeout` (Web API): vuelve al icono normal
      })
      .catch(() => undefined);
  }
  protected sign = (t: SectionType) => STRUCTURE_SIGN[t] ?? '';
  protected tone = (t: SectionType) => SECTION_META[t].tone.split(' ')[0]; // Solo el borde del tono
  protected badgeTone = (t: SectionType) => SECTION_META[t].tone.split(' ').slice(1).join(' '); // Fondo + texto del tono
  protected ipa = (ex: Example) => ipaForAccent(this.topic().language ?? 'en', this.speech.accent(), ex);
}
