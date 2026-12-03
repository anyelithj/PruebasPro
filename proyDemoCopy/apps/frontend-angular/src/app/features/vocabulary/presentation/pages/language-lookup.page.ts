import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { I18nService } from '@core/i18n/i18n.service';
import { TextImportService } from '@core/media/text-import.service'; // [DRY]: mismo extractor que canciones y cursos (PDF, Word, Excel, OCR, audio/video)
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { PronunciationButtonComponent } from '@shared/ui/molecules/pronunciation-button/pronunciation-button.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { VocabularyFacade } from '../../application/vocabulary.facade';
import { VocabularyRepository } from '../../domain/vocabulary.repository.port';
import { AUTO, LookupInputSchema, VOCAB_LANGUAGES, type LookupInput, type SourceLanguage, type TextKind, type TranslateResult, type VocabLanguage } from '../../domain/models/vocabulary';
import { TranslationCardComponent } from '../components/translation-card.component';
// [LanguageLookupPage · Presentación · Sprint 8.3 → rediseño 2026-10-23]: /traductor al estilo Google Translate — barra de idiomas con «intercambiar», dos paneles (original | traducción), subir CUALQUIER archivo (PDF, Word, Excel, imagen, audio/video) y, para palabras o frases cortas, la ficha con IPA UK/US y «guardar en mi vocabulario»
// [Patrón]: Container (smart) + Facade (VocabularyFacade) + Chunking (textos largos en trozos de ≤ CHUNK caracteres) | [Principio]: SRP + DIP (puerto VocabularyRepository) + DRY (TextImportService) | [Paradigma]: Declarativo + Reactivo (signals) + async/await
// [Deep link]: /traductor?q=umbrella&lang=en sigue funcionando (lo usan Next.js y los juegos) · [A11y]: etiquetas visibles, región viva para la traducción y el progreso, atajo Ctrl+Enter, botones con nombre accesible
// [Responsive]: paneles apilados en móvil, lado a lado desde lg
// [Detectar idioma · 2026-10-27]: el origen empieza en «Detectar idioma» (como Google Translate); FastAPI detecta sin LLM y la barra muestra «Detectado: Inglés»

const MAX_CHARS = 5000; // Tope del texto original (≈ 10 llamadas al LLM local)
const CHUNK = 480; // `TranslateTextDto.text` admite 500 → margen
const AUTO_MS = 900; // [2026-10-23 · 4.º pase]: pausa al teclear antes de traducir solo
const SHORT = 80; // Hasta aquí se muestra la ficha con IPA (palabras y frases cortas)

// [chunks]: parte el texto por líneas y frases sin cortar palabras; las líneas vacías se conservan | función pura (Paradigma Funcional)
export function chunks(text: string, size = CHUNK): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) {
      out.push(''); // Párrafo vacío: se mantiene el formato
      continue;
    }
    let buf = '';
    // `split` con lookbehind (ES2018): corta después de . ! ? 。 conservando el signo
    for (const sentence of line.split(/(?<=[.!?。])\s+/)) {
      if ((buf + ' ' + sentence).trim().length > size && buf) {
        out.push(buf.trim());
        buf = '';
      }
      buf += ` ${sentence}`;
      while (buf.trim().length > size) {
        const cut = buf.lastIndexOf(' ', size) > 0 ? buf.lastIndexOf(' ', size) : size; // Frase gigante → corte en el último espacio
        out.push(buf.slice(0, cut).trim());
        buf = buf.slice(cut);
      }
    }
    if (buf.trim()) out.push(buf.trim());
  }
  return out;
}

@Component({
  selector: 'aula-language-lookup-page',
  imports: [
    CardPageTemplate,
    ButtonComponent,
    IconComponent,
    SpinnerComponent,
    PronunciationButtonComponent,
    TranslationCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let tx = i18n.t().vocabulary;
    <aula-card-page [heading]="tx.lookupTitle" [subtitle]="tx.lookupSubtitle">
      <!-- [Diseño 13 · 2026-11-22]: UNA tarjeta con la barra ORIGEN ⇄ DESTINO arriba y los dos paneles (original | traducción) separados por una línea
           Sin «Tipo de texto» ni «Mi vocabulario» (pedido del usuario) · sin datos inventados (modelo, idiomas rápidos, historial didáctico, módulos MCER) -->
      <section class="surface overflow-hidden p-0" [attr.aria-label]="tx.lookupTitle">
        <!-- [Barra de idiomas]: <select> nativos con etiqueta visible + botón redondo «intercambiar» -->
        <div class="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
          <label for="tr-from" class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ tx.origin }}</label>
          <select id="tr-from" class="control w-auto min-w-40 rounded-full" [value]="source()" (change)="setSource($any($event.target).value)">
            <option [value]="auto" [selected]="source() === auto">{{ tx.detectLanguage }}</option>
            @for (code of languages; track code) {
              <option [value]="code" [selected]="code === source()">{{ i18n.languageName(code) }}</option>
            }
          </select>
          @if (source() === auto && detected(); as d) {
            <span role="status" class="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-tone-brand-soft px-2.5 py-1 font-mono text-xs font-semibold text-tone-brand">
              <aula-icon name="sparkles" [size]="12" /> {{ i18n.fmt(tx.detected, { lang: i18n.languageName(d) }) }}
            </span>
          }
          <button type="button" class="mx-auto grid size-10 place-items-center rounded-full border border-border bg-card text-primary transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" [attr.aria-label]="tx.swap" [title]="tx.swap" (click)="swap()">
            <aula-icon name="arrow-left-right" [size]="18" />
          </button>
          <label for="tr-to" class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ tx.destination }}</label>
          <select id="tr-to" class="control w-auto min-w-40 rounded-full" [value]="target()" (change)="target.set($any($event.target).value)">
            @for (code of languages; track code) {
              <option [value]="code" [selected]="code === target()">{{ i18n.languageName(code) }}</option>
            }
          </select>
        </div>

        <!-- [Dos paneles]: apilados en móvil · lado a lado desde lg con una línea divisoria -->
        <div class="grid lg:grid-cols-2 lg:divide-x lg:divide-border">
          <!-- [Original]: acepta un archivo soltado encima (HTML5 Drag and Drop API) -->
          <section
            class="relative flex flex-col p-4 transition-colors sm:p-5"
            [class.ring-2]="dragging()"
            [class.ring-inset]="dragging()"
            [class.ring-primary]="dragging()"
            [attr.aria-label]="tx.sourceLabel"
            (dragover)="onDragOver($event)"
            (dragleave)="dragging.set(false)"
            (drop)="onDrop($event)"
          >
            @if (dragging()) {
              <div class="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-tone-brand-soft/90 text-sm font-bold text-tone-brand" aria-hidden="true">
                <span class="inline-flex items-center gap-2"><aula-icon name="upload" [size]="20" /> {{ tx.dropHere }}</span>
              </div>
            }
            <div class="mb-2 flex items-center justify-between gap-2">
              <label for="tr-source" class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ tx.sourceLabel }}</label>
            </div>
            @if (fileName()) {
              <p class="mb-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-muted px-3 py-1 type-meta font-semibold text-muted-foreground">
                <aula-icon name="file-text" [size]="14" /> {{ i18n.fmt(tx.fileLoaded, { name: fileName() }) }}
              </p>
            }
            <!-- [2026-11-22]: «X» (borrar) en la esquina superior del área de texto y el contador debajo de ella | relative/absolute (Tailwind) -->
            <div class="relative flex flex-1 flex-col">
            <textarea
              id="tr-source"
              class="min-h-48 w-full flex-1 resize-y rounded-lg bg-transparent p-1 pr-10 text-lg leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring"
              [attr.lang]="from()"
              [attr.maxlength]="max"
              [placeholder]="tx.sourcePlaceholder"
              [value]="text()"
              (input)="onType($any($event.target).value)"
              (keydown.enter)="onEnter($event)"
              (keydown.control.enter)="run()"
              (keydown.meta.enter)="run()"
            ></textarea>
              @if (text()) {
                <button type="button" class="absolute right-0 top-0 grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" [attr.aria-label]="tx.clear" [title]="tx.clear" (click)="clear()">
                  <aula-icon name="x" [size]="18" />
                </button>
              }
              <span class="mt-1 self-end font-mono text-[11px] text-muted-foreground">{{ i18n.fmt(tx.chars, { n: text().length, max }) }}</span>
            </div>
            <!-- [Barra inferior]: escuchar · subir archivo · borrar (iconos con nombre accesible) + «Traducir ahora» -->
            <div class="mt-3 flex flex-wrap items-center gap-1 border-t border-border pt-3">
              @if (text().trim()) {
                <aula-pronunciation-button [text]="text().slice(0, 300)" [language]="from() ?? 'en'" [label]="tx.listen" />
              }
              <label class="grid size-9 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring" [title]="tx.uploadFile">
                <aula-icon name="upload" [size]="18" />
                <span class="sr-only">{{ tx.uploadFile }}</span>
                <input type="file" class="sr-only" [accept]="accept" [disabled]="busy()" (change)="readFile($any($event.target))" />
              </label>
              <button aulaButton type="button" class="ml-auto rounded-full" [disabled]="busy() || !text().trim() || from() === target()" (click)="run()"> <!-- [2026-11-25]: sin spinner en el botón: el progreso se ve en el centro de TRADUCCIÓN -->
                <aula-icon name="sparkles" /> {{ tx.translateNow }}
              </button>
            </div>
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
              <!-- [Traducción automática · 2026-10-30]: apagada por defecto; casilla nativa (teclado y lector de pantalla incluidos) -->
              <label class="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-muted-foreground">
                <input type="checkbox" class="size-4 accent-[var(--primary)]" [checked]="autoTranslate()" (change)="autoTranslate.set($any($event.target).checked)" />
                {{ tx.autoTranslate }}
              </label>
            </div>
            <p class="mt-1 type-meta text-muted-foreground">{{ tx.fileHint }} · {{ tx.shortcut }}</p>
          </section>

          <!-- [Traducción]: texto grande + IPA de la traducción (si el destino no es español y es corta) + acciones -->
          <section class="flex flex-col border-t border-border p-4 sm:p-5 lg:border-t-0" [attr.aria-label]="tx.targetLabel">
            <div class="mb-2 flex items-center justify-between gap-2">
              <p class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ tx.targetLabel }}</p>
              <span class="inline-flex items-center gap-1">
                <span class="font-mono text-[11px] text-muted-foreground">{{ target().toUpperCase() }} · {{ i18n.languageName(target()) }}</span>
                <!-- [2026-11-25 · «en TRADUCCIÓN aplique la X»]: la misma ✕ del texto de origen → borra texto y traducción (clear) · solo si hay algo que borrar -->
                @if (output() || text()) {
                  <button type="button" class="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" [attr.aria-label]="tx.clear" [title]="tx.clear" (click)="clear()">
                    <aula-icon name="x" [size]="18" />
                  </button>
                }
              </span>
            </div>
            <!-- [2026-11-25 · pedido del usuario «Traduciendo 1 de 3… no debe ir debajo del contenedor sino en el CENTRO de TRADUCCIÓN»]:
                 mientras traduce, el progreso va centrado dentro de esta caja (\`grid place-items-center\`, Tailwind) | aria-live anuncia el avance -->
            <div class="relative min-h-48 flex-1 whitespace-pre-wrap text-lg leading-relaxed" aria-live="polite" [attr.lang]="target()">
              @if (output()) {
                {{ output() }}
              } @else if (!busy()) {
                <span class="text-muted-foreground">{{ tx.targetEmpty }}</span>
              }
              @if (busy()) {
                <div class="absolute inset-0 grid place-items-center rounded-lg bg-card/80">
                  <aula-spinner [label]="status() || tx.translating" />
                </div>
              }
            </div>
            <!-- [2026-11-22]: sin «Transcripción fonética (IPA) UK/US» bajo la traducción (pedido del usuario); la ficha corta conserva su IPA -->
            @if (options().length) {
              <section class="mt-3 space-y-1 border-t border-border pt-3" [attr.aria-label]="tx.optionsTitle">
                <p class="type-meta font-semibold uppercase tracking-wide text-muted-foreground">{{ tx.optionsTitle }}</p>
                <dl class="space-y-1 text-sm">
                  @for (o of options(); track o.tipo) {
                    <div class="flex flex-wrap gap-x-2">
                      <dt class="type-meta font-semibold text-muted-foreground" [class.text-tone-brand]="o.tipo === 'natural'">{{ tx.options[o.tipo] }}</dt>
                      <dd [attr.lang]="target()" [class.font-semibold]="o.tipo === 'natural'">{{ o.texto }}</dd>
                    </div>
                  }
                </dl>
              </section>
            }
            <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
              @if (output()) {
                <aula-pronunciation-button [text]="output().slice(0, 300)" [language]="target()" [label]="tx.listen" />
                <button type="button" class="btn btn-outline btn-sm rounded-full" (click)="copy()"><aula-icon name="copy" /> {{ tx.copyShort }}</button>
                <button type="button" class="btn btn-ghost btn-sm" [attr.aria-label]="tx.download" [title]="tx.download" (click)="download()"><aula-icon name="download" /></button>
              }
              @if (!busy() && status()) {
                <span role="status" class="text-xs font-semibold text-tone-brand">{{ status() }}</span>
              }
            </div>
            @if (error()) {
              <p role="alert" class="mt-2 text-tone-danger">{{ error() }}</p>
            }
          </section>
        </div>
      </section>

      <!-- [Ficha corta]: palabra o frase breve en un idioma extranjero → IPA UK/US + guardar en el banco -->
      @if (facade.result.status() === 'success' && facade.result.data(); as lookup) {
        <section class="mt-4 rounded-2xl border border-border bg-gradient-soft p-3" [attr.aria-label]="tx.lookupDetailTitle">
          <h2 class="title-section mb-2">{{ tx.lookupDetailTitle }}</h2>
          <aula-translation-card [t]="tx" [lookup]="lookup" />
        </section>
      }

      <!-- [Historial]: consultas de esta visita; volver a una no hace otra petición -->
      @if (facade.history().length > 1) {
        <section class="mt-6" [attr.aria-label]="tx.history">
          <h2 class="title-section mb-2">{{ tx.history }}</h2>
          <ul class="flex flex-wrap gap-2">
            @for (h of facade.history(); track h.id || h.language + '|' + h.text) {
              <li>
                <button type="button" class="chip" [attr.aria-pressed]="facade.result.data()?.text === h.text && facade.result.data()?.language === h.language" (click)="show(h.text, h.language)">
                  {{ h.text }}
                </button>
              </li>
            }
          </ul>
        </section>
      }
    </aula-card-page>
  `,
})
export default class LanguageLookupPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(VocabularyFacade);
  private readonly repo = inject(VocabularyRepository);
  private readonly importer = inject(TextImportService);
  readonly q = input<string>(); // ?q= (withComponentInputBinding)
  readonly lang = input<string>(); // ?lang=

  protected readonly languages = VOCAB_LANGUAGES;
  protected readonly max = MAX_CHARS;
  // `.ttf/.mp3…` (accept): el extractor del BFF decide; aquí solo se filtra el diálogo
  // [2026-10-23 · 4.º pase]: sin filtro → CUALQUIER archivo; el extractor del BFF decide (PDF, Word, PowerPoint, Excel, OpenDocument, RTF, EPUB, texto, imagen, audio/video) y explica si no puede
  protected readonly accept = '';
  protected readonly auto = AUTO;
  protected readonly source = signal<SourceLanguage>(AUTO); // [2026-10-27]: «Detectar idioma» por defecto
  protected readonly detected = signal<VocabLanguage | null>(null); // Idioma que detectó FastAPI en la última traducción
  // [from]: idioma real del original — el elegido o el detectado (null mientras «auto» no ha detectado nada) | `computed` (signals)
  protected readonly from = computed<VocabLanguage | null>(() => (this.source() === AUTO ? this.detected() : (this.source() as VocabLanguage)));
  protected readonly target = signal<VocabLanguage>('es');
  // [2026-11-22]: sin selector «Tipo de texto» (pedido del usuario) → siempre «frase»; los títulos/expresiones siguen recibiendo sus opciones si la IA las da
  private readonly kind: TextKind = 'frase';
  protected readonly options = signal<TranslateResult['options']>([]); // Opciones del último título/expresión
  protected readonly text = signal('');
  protected readonly output = signal('');
  protected readonly busy = signal(false);
  protected readonly status = signal('');
  protected readonly error = signal('');
  protected readonly dragging = signal(false); // [2026-10-23 · 4.º pase]: hay un archivo arrastrándose sobre el panel
  protected readonly fileName = signal(''); // Archivo del que sale el texto original
  protected readonly autoTranslate = signal(false); // [Fix 2026-10-30]: apagado por defecto (la traducción cuesta ~40 s de IA) | `signal` (Angular): estado reactivo
  private typingTimer?: ReturnType<typeof setTimeout>; // `ReturnType<typeof setTimeout>` (TS): vale en navegador y en Node (tests)
  // `computed` (signals): la ficha con IPA solo tiene sentido para textos cortos en un idioma extranjero
  private readonly isShort = computed(() => this.text().trim().length > 0 && this.text().trim().length <= SHORT);

  constructor() {
    // [Deep link]: ?q= válido → rellena y traduce una vez
    effect(() => {
      const parsed = LookupInputSchema.safeParse({ text: this.q() ?? '', language: this.lang() ?? 'en' });
      if (!parsed.success) return;
      untracked(() => this.show(parsed.data.text, parsed.data.language));
    });
  }

  // [swap]: intercambia idiomas y textos (la traducción pasa a ser el original)
  // [2026-10-27]: con «Detectar idioma» el destino pasa a ser el idioma detectado (o el opuesto al español si aún no hay detección)
  // [Fix 2026-11-22]: antes se vaciaba la traducción → al 2.º intercambio el original no cambiaba y se perdía la traducción; ahora los DOS paneles se intercambian (A ⇄ B ⇄ A…)
  protected swap(): void {
    const [s, t] = [this.from() ?? (this.target() === 'es' ? 'en' : 'es'), this.target()];
    this.source.set(t);
    this.target.set(s);
    this.detected.set(null);
    this.options.set([]); // Las alternativas eran de la dirección anterior
    if (this.output()) {
      const original = this.text(); // Copia temporal: los signals no admiten swap por desestructuración
      this.text.set(this.output());
      this.output.set(original);
    }
  }

  // [onType · 2026-10-23 · 4.º pase]: texto escrito → traducción automática a los AUTO_MS sin teclear | [Patrón]: Debounce
  // Solo textos cortos (≤ CHUNK): uno largo se traduce por trozos con el botón para no saturar la IA a cada tecla
  protected onType(value: string): void {
    this.text.set(value);
    if (this.source() === AUTO && !value.trim()) this.detected.set(null);
    this.fileName.set('');
    clearTimeout(this.typingTimer);
    if (this.autoTranslate() && value.trim() && value.trim().length <= CHUNK) this.typingTimer = setTimeout(() => void this.run(), AUTO_MS);
  }

  // [detectNow · 2026-10-30]: Enter → «Detectado: X» SIN traducir | FastAPI detecta sin LLM (< 5 ms) | Enter sigue insertando el salto de línea (no hay preventDefault)
  // `async/await` (ES2017) + `firstValueFrom` (RxJS): Observable → Promise | [Principio]: Fail Soft — si falla, la traducción detecta igualmente con «auto»
  // [onEnter · 2026-11-03]: con un idioma elegido Enter no hacía nada → traduce (Shift+Enter inserta el salto de línea; `keydown.enter` de Angular no casa con modificadores)
  protected onEnter(event: Event): void {
    if (this.source() === AUTO) {
      void this.detectNow();
      return;
    }
    event.preventDefault();
    void this.run();
  }

  protected async detectNow(): Promise<void> {
    const text = this.text().trim();
    if (this.source() !== AUTO || !text) return;
    try {
      const { language } = await firstValueFrom(this.repo.detect(text.slice(0, CHUNK)));
      this.detected.set(language);
      // Mismo idioma que el destino → se cambia el destino; si no, el botón Traducir quedaría deshabilitado (from === target)
      if (language === this.target()) this.target.set(language === 'es' ? 'en' : 'es');
    } catch {
      this.detected.set(null);
    }
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault(); // Sin esto el navegador abriría el archivo en la pestaña
    this.dragging.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) void this.translateFile(file);
  }

  // [download]: Blob (Web API) + <a download> temporal → archivo «traduccion-<idioma>.txt»
  protected download(): void {
    const url = URL.createObjectURL(new Blob([this.output()], { type: 'text/plain;charset=utf-8' }));
    const base = this.fileName().replace(/\.[^.]+$/, '') || 'traduccion';
    Object.assign(document.createElement('a'), { href: url, download: `${base}-${this.target()}.txt` }).click();
    URL.revokeObjectURL(url);
  }

  // [setSource]: cambio manual del origen → la detección anterior deja de valer
  protected setSource(value: SourceLanguage): void {
    this.source.set(value);
    this.detected.set(null);
  }

  protected clear(): void {
    this.detected.set(null);
    this.fileName.set('');
    this.text.set('');
    this.output.set('');
    this.error.set('');
    this.status.set('');
  }

  protected show(text: string, language: string): void {
    this.source.set(language as VocabLanguage);
    if (language === this.target()) this.target.set(language === 'es' ? 'en' : 'es');
    this.text.set(text);
    void this.run();
  }

  // [run]: traduce por trozos (progreso visible) y, si el texto es corto, pide además la ficha con IPA | [Patrón]: Chunking + Progressive Rendering
  protected async run(): Promise<void> {
    const text = this.text().trim().slice(0, MAX_CHARS);
    const tx = this.i18n.t().vocabulary;
    if (!text || this.busy() || this.from() === this.target()) return;
    this.busy.set(true);
    this.error.set('');
    this.output.set('');
    this.options.set([]);
    // [Detectar idioma]: el 1.er trozo va con «auto»; los siguientes con el idioma ya detectado (coherencia + una sola detección)
    let source: SourceLanguage = this.source();
    if (source === AUTO) this.detected.set(null);
    try {
      if (this.isShort() && source !== AUTO && source !== 'es') void this.facade.lookup({ text, language: source as LookupInput['language'] });
      const parts = chunks(text);
      const done: string[] = [];
      const real = parts.filter(Boolean).length;
      let n = 0;
      for (const part of parts) {
        if (!part) {
          done.push('');
          continue;
        }
        this.status.set(real > 1 ? this.i18n.fmt(tx.progress, { n: ++n, total: real }) : tx.translating);
        // [Caso C]: el tipo solo aplica a un texto de un trozo (un título o una expresión); un documento largo se traduce como frases
        const res = await firstValueFrom(this.repo.translate(part, source, this.target(), this.kind));
        if (res.options.length) this.options.set(res.options);
        if (source === AUTO && res.detected) {
          source = res.detected;
          this.detected.set(res.detected);
          // Ficha con IPA: ahora que se conoce el idioma (la caché de NestJS indexa por idioma real, nunca por «auto»)
          if (this.isShort() && res.detected !== 'es') void this.facade.lookup({ text, language: res.detected });
        }
        done.push(res.translation);
        this.output.set(done.join('\n').replace(/\n{3,}/g, '\n\n')); // Se pinta a medida que llega
      }
      this.status.set('');
      // [Mismo idioma · 2026-10-27]: el texto ya estaba en el idioma destino → se cambia el destino y se traduce otra vez (como Google Translate)
      if (this.source() === AUTO && this.detected() === this.target()) {
        this.target.set(this.target() === 'es' ? 'en' : 'es');
        queueMicrotask(() => void this.run()); // `queueMicrotask` (Web API): tras el `finally` (busy = false)
      }
    } catch {
      this.error.set(tx.translateError);
      this.status.set('');
    } finally {
      this.busy.set(false);
    }
  }

  // [readFile]: cualquier archivo → texto (BFF /api/media/extract-text) → panel original → detecta el idioma (traducir sigue siendo con el botón)
  protected async readFile(el: HTMLInputElement): Promise<void> {
    const file = el.files?.[0];
    el.value = ''; // Permite volver a elegir el mismo archivo
    if (file) await this.translateFile(file);
  }

  // [translateFile]: compartido por «Subir archivo» y arrastrar/soltar | [Principio]: DRY
  private async translateFile(file: File): Promise<void> {
    const tx = this.i18n.t().vocabulary;
    this.busy.set(true);
    this.error.set('');
    this.status.set(this.i18n.fmt(tx.readingFile, { name: file.name }));
    try {
      const r = await this.importer.fromFile(file, this.source());
      this.text.set(r.text.slice(0, MAX_CHARS));
      this.fileName.set(file.name);
    } catch (err) {
      const body = (err as { error?: { message?: string } }).error;
      this.error.set(body?.message ?? (err instanceof Error ? err.message : String(err)));
      return;
    } finally {
      this.busy.set(false);
      this.status.set('');
    }
    // [Fix 2026-10-30]: antes traducía sola → ahora solo detecta; con «Traducir mientras escribo» marcado sigue traduciendo
    await (this.autoTranslate() ? this.run() : this.detectNow());
  }

  // [copy]: Clipboard API (requiere contexto seguro; en localhost lo es)
  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.output());
    this.status.set(this.i18n.t().vocabulary.copied);
  }
}
