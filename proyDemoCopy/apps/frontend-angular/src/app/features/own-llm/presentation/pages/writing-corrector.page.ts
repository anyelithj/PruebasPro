import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormField, form, maxLength, minLength, required, submit } from '@angular/forms/signals';
import { I18nService } from '@core/i18n/i18n.service';
import { ButtonComponent } from '@shared/ui/atoms/button/button.component';
import { IconComponent } from '@shared/ui/atoms/icon/icon.component';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { TextInputComponent } from '@shared/ui/atoms/text-input/text-input.component';
import { FormFieldComponent } from '@shared/ui/molecules/form-field/form-field.component';
import { PronunciationButtonComponent } from '@shared/ui/molecules/pronunciation-button/pronunciation-button.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { OwnLlmFacade } from '../../application/own-llm.facade';
import { acceptAll, acceptFinding, AUTO, countByType, countWords, ERROR_TYPES, ignoreFinding, LEVELS, MAX_TEXT, qualityReport, quoteParts, WRITING_LANGUAGES, type ErrorType, type WritingLanguageOrAuto } from '../../domain/models/own-llm';
import { TextImportService, TEXT_IMPORT_ACCEPT } from '@core/media/text-import.service'; // [2026-11-24]: «Adjuntar archivo» con el MISMO extractor del portal (PDF, Word, texto, OCR)
import { ERROR_TONE, MarkedTextComponent } from '../components/marked-text.component';
import { markWords } from '@features/dialogues/domain/models/dialogues'; // [2026-11-06]: mismo marcado palabra a palabra que Diálogos
// [WritingCorrectorPage · Presentación]: corrector al estilo GrammarMama — editor SIEMPRE editable (Signal Forms) → «Corregir» → a su lado «Explicaciones» (original → corregido · categoría · por qué, en español) y debajo:
// «Original (errores resaltados)» · «Texto corregido» (🔊 escuchar + Copiar + usar en el editor)
// [Patrón]: Container (inyecta la fachada, sin HTTP) + Snapshot (el resultado es una foto del texto enviado; el editor sigue libre) | [Principio]: SRP + DIP + DRY | [Paradigma]: Declarativo + Reactivo (signals)
// [Fix 2026-10-28]: (1) el editor ya no se sustituye por el texto marcado → se puede borrar/escribir en cualquier momento sin pulsar «Editar»
// (2) «Detectado: Inglés» va junto al selector de idioma y la corrección usa ese idioma (FastAPI lo detecta; antes los empates caían al idioma por defecto)
// (3) categorías como GrammarMama (Ortografía, Mayúsculas, Gramática…) y explicación por error SIEMPRE en español
// [A11y]: resultado en región `aria-live` · marcas = botones con nombre «Tipo: «x» → «y»» que llevan a su explicación · resaltado + subrayado distinto por tipo (no solo color) · Ctrl+Enter corrige
// [Responsive]: original y corregido apilados en móvil, lado a lado desde lg

const SPEAK_MAX = 300; // [DRY con /traductor]: mismo tope de caracteres que se envían a la voz (audio del servidor)

@Component({
  selector: 'aula-writing-corrector-page',
  imports: [
    FormField,
    CardPageTemplate,
    FormFieldComponent,
    TextInputComponent,
    ButtonComponent,
    SpinnerComponent,
    MarkedTextComponent,
    IconComponent,
    LevelTintDirective,
    PronunciationButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().ownLlm;
    @let rv = facade.review();
    <aula-card-page [heading]="t.title" [subtitle]="t.subtitle">
      <!-- [Color por nivel · Sprint 7.8]: la ficha toma el color MCER elegido; el nivel también va en texto -->
      <div [aulaLevel]="model().level" class="space-y-4">
        <!-- [Rejilla · 2026-10-31]: editor a la izquierda + explicaciones a la derecha desde lg; sin errores el editor ocupa todo el ancho -->
        <div [class]="showExplanations() ? 'grid gap-4 lg:grid-cols-2' : 'grid gap-4'">
        <form
          class="surface flex min-w-0 flex-col overflow-hidden"
          (submit)="onSubmit($event)"
          (keydown.control.enter)="onSubmit($event)"
          (keydown.meta.enter)="onSubmit($event)"
          novalidate
        >
          <!-- [Barra superior]: idioma (Detectar por defecto) + «Detectado: X» al lado · nivel -->
          <div class="flex flex-wrap items-end gap-3 border-b border-border bg-linear-135 from-(--lvl-deep)/10 to-(--lvl)/5 p-3">
            <aula-form-field fieldId="writing-language" [label]="t.language" class="w-full sm:w-auto">
              <!-- <select> nativo enlazado con [formField]: Signal Forms sincroniza el valor sin adaptador -->
              <select id="writing-language" class="control w-full sm:w-48" [formField]="f.language">
                <option [value]="auto">{{ t.detectLanguage }}</option>
                @for (l of languages; track l) {
                  <option [value]="l">{{ i18n.languageName(l) }}</option>
                }
              </select>
            </aula-form-field>
            <aula-form-field fieldId="writing-level" [label]="t.level" class="w-32">
              <select id="writing-level" class="control w-full" [formField]="f.level">
                @for (l of levels; track l) {
                  <option [value]="l">{{ l }}</option>
                }
              </select>
            </aula-form-field>
            <!-- [2026-10-30]: «Detectado: X» DESPUÉS de Idioma y Nivel (antes en medio) | mb-2: alineado con los selectores (flex items-end) -->
            @if (detected(); as d) {
              <span role="status" class="mb-2 inline-flex shrink-0 items-center gap-1 rounded-full bg-tone-brand-soft px-2.5 py-1 text-xs font-semibold text-tone-brand">
                <aula-icon name="sparkles" [size]="12" /> {{ i18n.fmt(t.detected, { lang: i18n.languageName(d) }) }}
              </span>
            }
          </div>

          <!-- [Estadísticas · 2026-11-22 · diseños 15/41]: palabras · caracteres · minutos de lectura (≈ 200 palabras/min), calculados del texto -->
          <div class="flex flex-wrap items-center justify-between gap-2 px-3 pt-3">
          <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground" aria-live="polite">
            <span><b class="text-foreground tabular-nums">{{ words() }}</b> {{ t.wordsLabel }}</span>
            <span aria-hidden="true">·</span>
            <span><b class="text-foreground tabular-nums">{{ model().text.length }}</b> {{ t.charsLabel }}</span>
            <span aria-hidden="true">·</span>
            <span class="inline-flex items-center gap-1 text-tone-brand"><aula-icon name="clock" [size]="12" /> {{ i18n.fmt(t.readingTime, { n: readingMinutes() }) }}</span>
          </p>
          <!-- [Barra del editor · 2026-11-24 · diseño 41]: deshacer · rehacer · pegar · adjuntar · escuchar · copiar · borrar | iconos con nombre accesible + globo «tip» (role="toolbar", WAI-ARIA) -->
          <div role="toolbar" [attr.aria-label]="t.toolbarLabel" class="flex flex-wrap items-center gap-0.5">
            <button type="button" class="tip grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40" [attr.data-tip]="t.undo" [attr.aria-label]="t.undo" [disabled]="!past().length" (click)="undo()"><aula-icon name="undo-2" [size]="16" /></button>
            <button type="button" class="tip grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40" [attr.data-tip]="t.redo" [attr.aria-label]="t.redo" [disabled]="!future().length" (click)="redo()"><aula-icon name="redo-2" [size]="16" /></button>
            <button type="button" class="tip grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40" [attr.data-tip]="t.paste" [attr.aria-label]="t.paste" (click)="paste()"><aula-icon name="clipboard" [size]="16" /></button>
            <!-- Botón visible que abre el <input type="file"> oculto (selector nativo; teclado gratis) -->
            <button type="button" class="tip grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40" [attr.data-tip]="t.upload" [attr.aria-label]="t.upload" (click)="fileInput.click()"><aula-icon name="upload" [size]="16" /></button>
            <input #fileInput type="file" class="hidden" [accept]="accept" (change)="upload($any($event.target))" />
            <aula-pronunciation-button [text]="model().text.slice(0, speakMax)" [language]="detected() ?? correctedIn() ?? 'en'" [label]="t.listenText" />
            <button type="button" class="tip grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40" [attr.data-tip]="t.copyText" [attr.aria-label]="t.copyText" [disabled]="!model().text" (click)="copyText()"><aula-icon name="copy" [size]="16" /></button>
            <button type="button" class="tip grid size-8 place-items-center rounded-lg text-tone-danger hover:bg-tone-danger-soft disabled:opacity-40" [attr.data-tip]="t.clear" [attr.aria-label]="t.clear" [disabled]="!model().text" (click)="clear()"><aula-icon name="trash-2" [size]="16" /></button>
          </div>
          </div>
          @if (editorStatus()) {
            <p role="status" class="px-3 pt-1 type-meta font-semibold text-tone-brand">{{ editorStatus() }}</p>
          }
          <!-- [Fix 2026-10-28 · Editor siempre editable]: el textarea nunca se oculta ni se bloquea tras corregir (como GrammarMama) -->
          <aula-form-field #textField fieldId="writing-text" [label]="t.text" [error]="textError()" class="block p-3">
            <!-- [Borrar · 2026-10-30]: la ✕ va DENTRO del área de texto, arriba a la derecha (como Google Translate) | absolute (CSS) sobre el contenedor relative -->
            <!-- [Resaltado DENTRO del área de texto · 2026-11-24 · diseño 15]: capa espejo detrás del <textarea> (mismo tamaño, relleno y letra) con cada error
                 en el fondo y subrayado de su tipo (ondulado, doble, discontinuo…: forma + color, WCAG 1.4.1); el textarea va encima con fondo transparente → sigue editable.
                 \`field-sizing: content\` (CSS): el área crece con el texto → sin scroll interno que desalinee la capa | ponytail: Firefox aún no lo soporta → si el área se desplaza la capa puede desfasarse; sincronizar scrollTop si hace falta.
                 Si el texto cambia (las posiciones ya no cuadran) la capa se oculta hasta volver a «Comprobar». La ✕ pasó a la barra del editor (papelera). -->
            <div class="relative rounded-lg bg-muted [&_textarea]:relative [&_textarea]:z-10 [&_textarea]:min-h-48 [&_textarea]:resize-none [&_textarea]:leading-7 [&_textarea]:[field-sizing:content]" [class]="highlight() ? '[&_textarea]:bg-transparent' : ''" (click)="onCaret($event)" (keyup)="onCaret($event)">
              @if (highlight()) {
                <div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words rounded-lg border border-transparent px-3 py-2 leading-7 text-transparent [font-size:var(--fs-label)]">@for (seg of facade.segments(); track $index) {@if (seg.finding === null) {<span>{{ seg.text }}</span>} @else {<mark class="rounded-sm text-transparent underline decoration-2 underline-offset-4" [class]="markClass(seg.finding)">{{ seg.text }}</mark>}}</div>
              }
              <aula-text-input
                [formField]="f.text"
                inputId="writing-text"
                [multiline]="true"
                [rows]="8"
                [placeholder]="t.placeholder"
                [describedBy]="textField.describedBy()"
              />
            </div>
            <!-- [Globo del error · diseño 15 «Confusión homófona · ORTOGRAFÍA»]: el cursor (o clic) sobre una palabra resaltada muestra su tipo, la explicación y «Sustituir por» con Aplicar / Ignorar -->
            @if (highlight() && selected() !== null && findings()[selected()!]; as fi) {
              <div role="status" class="mt-2 rounded-xl bg-foreground p-3 text-background shadow-lg">
                <p class="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
                  <span class="inline-flex items-center gap-1.5"><aula-icon name="circle-alert" [size]="16" /> «{{ fi.original }}»</span>
                  <span class="text-[11px] uppercase tracking-wider opacity-80">{{ t.types[fi.type] }}</span>
                </p>
                <p class="mt-1 text-sm opacity-90" lang="es">{{ fi.explanation_es }}</p>
                <p class="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span class="font-mono text-xs">{{ t.replaceWith }} <b>{{ fi.correction || '∅' }}</b></span>
                  <span class="flex gap-1.5">
                    <button type="button" class="btn btn-sm bg-background/15 text-background hover:bg-background/25" (click)="ignore(selected()!)">{{ t.ignore }}</button>
                    <button type="button" class="btn btn-primary btn-sm" (click)="apply(selected()!)">{{ t.apply }}</button>
                  </span>
                </p>
              </div>
            }
          </aula-form-field>

          <!-- [Barra inferior]: contadores + borrar + corregir -->
          <div class="flex flex-wrap items-center gap-2 border-t border-border p-3">
            <span class="text-xs text-muted-foreground" aria-live="polite">
              {{ i18n.fmt(t.chars, { n: model().text.length, max }) }} · {{ i18n.fmt(t.words, { n: words() }) }}
            </span>
            <!-- [Textos largos · 2026-11-24]: «Corrigiendo parte 2 de 4…» mientras se corrige por trozos -->
            @if (facade.progress(); as pr) {
              <span role="status" class="type-meta font-semibold text-tone-brand">{{ i18n.fmt(t.progress, { done: pr.done, total: pr.total }) }}</span>
            }
            <span class="ml-auto flex flex-wrap items-center gap-2">
              <button aulaButton type="submit" [loading]="facade.correction.loading()">
                {{ facade.correction.loading() ? t.submitting : t.submit }}
              </button>
            </span>
          </div>
        </form>

          <!-- [Explicaciones · Fix 2026-10-31]: a la DERECHA de Idioma · Nivel · Tu redacción (antes al final, lejos del texto) | apiladas en móvil
               «original → corregido · Categoría · explicación en español» (una por error, en el orden del texto) | overflow-y-auto + tabindex: la lista larga se desplaza también con teclado (WCAG 2.1.1) -->
          @if (showExplanations()) {
            <!-- [Misma altura · 2026-11-24 · pedido del usuario]: la celda se estira con la del formulario (grid stretch) y el aside NO aporta altura (\`h-0 min-h-full\`, CSS) → mide lo mismo que «Idioma · Nivel · Tu redacción» y su lista se desplaza dentro -->
            <aside class="surface min-w-0 p-3 lg:h-0 lg:min-h-full lg:overflow-y-auto" tabindex="0" aria-live="polite" [attr.aria-label]="t.explanations">
              <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 class="title-section">{{ t.explanations }}</h2>
                <span class="badge bg-tone-brand-soft text-tone-brand">{{ i18n.fmt(t.totalFindings, { n: findings().length }) }}</span>
              </div>
              <!-- [Filtro por tipo · 2026-11-22 · diseño 41 «Hallazgos pendientes»]: Todos · Ortografía · Gramática… (solo los tipos presentes) | aria-pressed = estado del filtro -->
              <div class="mb-3 flex flex-wrap gap-1.5" role="group" [attr.aria-label]="t.filterFindings">
                <button type="button" class="chip" [attr.aria-pressed]="filter() === null" (click)="filter.set(null)">{{ t.allFindings }} ({{ findings().length }})</button>
                @for (type of presentTypes(); track type.key) {
                  <button type="button" class="chip" [attr.aria-pressed]="filter() === type.key" (click)="filter.set(type.key)">{{ t.types[type.key] }} ({{ type.n }})</button>
                }
              </div>
              <!-- [Aplicar todas · diseño 41 «Aplicar correcciones restantes»] -->
              <button type="button" class="btn btn-primary btn-sm mb-3 w-full" (click)="applyAll()"><aula-icon name="wand-sparkles" /> {{ i18n.fmt(t.applyAll, { n: findings().length }) }}</button>
              <ol class="space-y-2">
                @for (fi of findings(); track fi.start) {
                  @if (filter() === null || filter() === fi.type) {
                  <li
                    [id]="'writing-finding-' + $index"
                    tabindex="-1"
                    class="rounded-xl border border-l-4 p-3 transition-colors focus-visible:outline-2 focus-visible:outline-ring"
                    [class]="tone[fi.type].bar + (selected() === $index ? ' border-(--lvl) shadow-sm' : ' border-border')"
                  >
                    <!-- [Tarjeta de sugerencia · 2026-11-22 · diseño 15]: categoría en chip + «Párrafo N», original → corrección en cajas, explicación en español -->
                    <p class="flex flex-wrap items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                        <span class="size-2 shrink-0 rounded-full" [class]="tone[fi.type].dot" aria-hidden="true"></span>
                        {{ t.types[fi.type] }}
                      </span>
                      @if (rv && fi.start !== null) { <!-- [Fix 2026-11-22]: \`start\` es nullable (servidor no localizó el error) → sin posición no hay «Párrafo N» | Narrowing de TS en plantilla Angular -->

                        <span class="font-mono text-[11px] text-muted-foreground">{{ i18n.fmt(t.paragraphN, { n: paragraphOf(rv.text, fi.start) }) }}</span>
                      }
                    </p>
                    <!-- [2026-11-25 · «le faltan títulos: error y corrección»]: <dl> con rótulo visible sobre cada fragmento (término = Error / Corrección) -->
                    <!-- [2026-11-25 · pedido del usuario «ordenado así: ERROR / texto · CORRECCIÓN / texto»]: cada bloque ocupa TODO el ancho, uno debajo del otro
                         (antes 3 columnas estrechas: error → corrección) | grid gap-2 (Tailwind) · break-words: frases largas sin desbordar -->
                    <dl class="mt-2 grid gap-2 rounded-lg bg-muted/50 p-2 text-sm">
                      <div class="min-w-0">
                        <dt class="title-overline text-tone-danger">{{ t.errorLabel }}</dt>
                        <dd class="mt-0.5 break-words font-mono" [attr.lang]="correctedIn()"><s class="rounded bg-tone-danger-soft px-1.5 py-0.5 text-tone-danger">{{ fi.original }}</s></dd>
                      </div>
                      <div class="min-w-0">
                        <dt class="title-overline text-tone-brand">{{ t.correctionLabel }}</dt>
                        <dd class="mt-0.5 break-words font-mono" [attr.lang]="correctedIn()"><b class="rounded bg-tone-brand-soft px-1.5 py-0.5 text-tone-brand">{{ fi.correction || '∅' }}</b></dd>
                      </div>
                    </dl>
                    <!-- \`lang="es"\` (HTML): la explicación SIEMPRE está en español → el lector de pantalla la pronuncia bien aunque el texto sea inglés -->
                    <!-- [Citas en color · 2026-11-24]: lo citado erróneo en rojo/vinotinto tachado y la forma correcta en azul (quoteParts, dominio) | tachado = no solo color (WCAG 1.4.1) -->
                    <p class="mt-1 text-muted-foreground" lang="es">@for (q of quoteParts(fi.explanation_es, fi.original, fi.correction); track $index) {@if (q.tone === 'wrong') {<s class="font-semibold text-tone-danger">{{ q.text }}</s>} @else if (q.tone === 'right') {<b class="text-tone-brand">{{ q.text }}</b>} @else {<span>{{ q.text }}</span>}}</p>
                    <!-- [Aplicar · Ignorar · 2026-11-24 · diseño 15]: aplicar reescribe el texto del editor y desplaza las demás marcas; ignorar solo quita la sugerencia -->
                    <p class="mt-2 flex justify-end gap-2">
                      <button type="button" class="btn btn-ghost btn-sm" [attr.aria-label]="t.ignore + ': ' + fi.original" (click)="ignore($index)">{{ t.ignore }}</button>
                      <button type="button" class="btn btn-primary btn-sm" [attr.aria-label]="t.apply + ': ' + fi.original + ' → ' + (fi.correction || '∅')" (click)="apply($index)">{{ t.apply }}</button>
                    </p>
                  </li>
                  }
                }
              </ol>
            </aside>
          }
        </div>

        <!-- [Resultado]: región viva — original resaltado · texto corregido · explicaciones -->
        <section class="space-y-4" aria-live="polite" [attr.aria-busy]="facade.correction.loading()" [attr.aria-label]="t.findings">
          @switch (facade.correction.status()) {
            @case ('loading') {
              <aula-spinner [label]="facade.progress() ? i18n.fmt(t.progress, { done: facade.progress()!.done, total: facade.progress()!.total }) : t.submitting" />
            }
            @case ('error') {
              <p role="alert" class="rounded-lg border border-tone-danger-line bg-tone-danger-soft p-3 text-tone-danger">
                {{ facade.correction.error() }}
              </p>
            }
            @case ('success') {
              @if (facade.correction.data(); as r) {
                <!-- [2026-11-06 · Puntuación]: % grande + mensaje + palabra a palabra (mismo diseño que la corrección de Diálogos; rojo tachado / verde subrayado, no solo color) -->
                <div class="space-y-3 rounded-xl border border-border bg-card p-4">
                  <!-- [Calidad · 2026-11-24 · diseño 41 «Calidad C1 Académica · APTO · 94/100»]: puntuación + veredicto + 4 dimensiones (hallazgos reales + índice de Guiraud) + contadores -->
                  <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p class="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{{ t.precisionIndex }}</p>
                      <h2 class="title-section">{{ i18n.fmt(t.qualityTitle, { level: model().level }) }}</h2>
                    </div>
                    <!-- Veredicto en TEXTO (APTO / POR MEJORAR) además del color -->
                    <span class="badge" [class]="score() >= 70 ? 'bg-tone-success-soft text-tone-success' : 'bg-tone-warning-soft text-tone-warning'">{{ score() >= 70 ? t.fit : t.unfit }}</span>
                  </div>
                  <div class="grid gap-5 md:grid-cols-[minmax(0,16rem)_1fr] md:items-center">
                    <div class="flex items-center gap-4 rounded-xl bg-muted/50 p-4">
                      <div class="grid size-20 shrink-0 place-items-center rounded-full" [style.background]="'conic-gradient(var(--primary) ' + score() + '%, var(--muted) 0)'" role="img" [attr.aria-label]="score() + ' / 100'">
                        <span class="grid size-16 place-items-center rounded-full bg-card" [class]="score() >= 70 ? 'text-primary' : 'text-tone-warning'"><aula-icon [name]="score() >= 70 ? 'shield-check' : 'triangle-alert'" [size]="22" /></span>
                      </div>
                      <p class="min-w-0">
                        <span class="text-3xl font-extrabold tabular-nums">{{ score() }}</span><span class="text-sm font-semibold text-muted-foreground"> / 100 pts</span>
                        <span class="block type-meta text-muted-foreground">{{ score() >= 70 ? t.fitHint : t.unfitHint }}</span>
                      </p>
                    </div>
                    <ul class="space-y-3">
                      <!-- [2026-11-25 · «diferentes colores para que se vea más vivo»]: cada dimensión con SU tono (rowTone) en el punto, el % y la barra · el texto sigue diciendo la nota (no solo color) -->
                      @for (row of quality().rows; track row.key) {
                        <li class="rounded-lg border-l-4 px-3 py-1.5" [class]="rowTone[row.key].soft">
                          <p class="flex flex-wrap items-center justify-between gap-2 text-sm">
                            <span class="inline-flex items-center gap-1.5 font-semibold"><span class="size-2 rounded-full" [class]="rowTone[row.key].bar" aria-hidden="true"></span>{{ i18n.fmt(t.quality[row.key], { g: quality().guiraud }) }}</span>
                            <span class="font-semibold tabular-nums" [class]="rowTone[row.key].text">{{ row.pct }} % · {{ grade(row.pct) }}</span>
                          </p>
                          <span class="mt-1 block h-2 overflow-hidden rounded-full bg-card" role="progressbar" [attr.aria-label]="t.quality[row.key]" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="row.pct">
                            <span class="block h-full rounded-full" [class]="rowTone[row.key].bar" [style.width.%]="row.pct"></span>
                          </span>
                          <span class="type-meta text-muted-foreground">{{ row.key === 'lexicon' ? lexiconHint() : pendingLabel(row.n) }}</span>
                        </li>
                      }
                    </ul>
                  </div>
                  <!-- [Contadores · diseño 15]: Ortografía · 1 alerta | Gramática · 1 aviso | Puntuación · 1 regla | Estilo MCER · 1 mejora (siempre los cuatro, también en 0) -->
                  <ul class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    @for (c of counters(); track c.key) {
                      <li class="rounded-lg border-l-4 bg-muted/60 px-3 py-2" [class]="tone[c.tone].bar">
                        <p class="text-[11px] text-muted-foreground">{{ t.counters[c.key] }}</p>
                        <p class="inline-flex items-center gap-1.5 text-sm font-bold">
                          <span class="size-2 rounded-full" [class]="tone[c.tone].dot" aria-hidden="true"></span>
                          {{ unitLabel(c.key, c.n) }}
                        </p>
                      </li>
                    }
                  </ul>
                  <p class="font-semibold">{{ i18n.fmt(score() >= 90 ? t.scoreGreat : score() >= 70 ? t.scoreGood : t.scoreWeak, { pct: score() }) }}</p>
                  @if (partial()) {
                    <p role="alert" class="rounded-lg border border-tone-warning-line bg-tone-warning-soft p-3 text-sm text-tone-warning">{{ i18n.fmt(t.partial, { n: partial() }) }}</p>
                  }
                  @if (rv && findings().length) {
                    <p class="type-meta font-semibold text-muted-foreground">{{ t.yoursMarked }}</p>
                    <p class="leading-relaxed" [attr.lang]="correctedIn()">
                      @for (w of markWords(rv.text, r.corrected_text); track $index) {
                        <span [class]="w.ok === false ? 'rounded bg-tone-danger-soft px-0.5 text-tone-danger line-through' : ''">{{ w.text }}</span>
                      }
                    </p>
                    <p class="type-meta font-semibold text-muted-foreground">{{ t.fixedMarked }}</p>
                    <p class="text-lg leading-relaxed" [attr.lang]="correctedIn()">
                      @for (w of markWords(r.corrected_text, rv.text); track $index) {
                        <span [class]="w.ok === false ? 'rounded bg-tone-brand-soft px-0.5 font-semibold text-tone-brand underline' : ''">{{ w.text }}</span>
                      }
                    </p>
                  }
                </div>
                <!-- [Cabecera]: nº de errores + idioma usado + leyenda de colores con cifras -->
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                    [class]="findings().length ? 'bg-tone-danger-soft text-tone-danger' : 'bg-tone-brand-soft text-tone-brand'"
                  >
                    <aula-icon [name]="findings().length ? 'triangle-alert' : 'check'" [size]="14" />
                    {{ findings().length === 1 ? t.errorsOne : findings().length ? i18n.fmt(t.errorsCount, { n: findings().length }) : t.noFindings }}
                  </span>
                  @if (correctedIn(); as lang) {
                    <span class="type-meta text-muted-foreground">{{ i18n.fmt(t.correctedIn, { lang: i18n.languageName(lang) }) }}</span>
                  }
                  @if (findings().length) {
                    <span class="flex flex-wrap gap-1.5 sm:ml-auto" role="list" [attr.aria-label]="t.legend">
                      @for (type of presentTypes(); track type.key) {
                        <span role="listitem" class="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold">
                          <span class="size-2 rounded-full" [class]="tone[type.key].dot" aria-hidden="true"></span>
                          {{ t.types[type.key] }} · {{ type.n }}
                        </span>
                      }
                    </span>
                  }
                </div>

                <div class="grid gap-4 lg:grid-cols-2">
                  <!-- [Original (errores resaltados)]: foto del texto ENVIADO (los índices del servidor se refieren a él) -->
                  @if (rv) {
                    <article class="surface min-w-0 p-3">
                      <h2 class="title-section mb-1">{{ t.original }}</h2>
                      <aula-marked-text
                        [segments]="facade.segments()"
                        [findings]="rv.findings"
                        [typeLabels]="t.types"
                        [selected]="selected()"
                        [lang]="correctedIn()"
                        (pick)="pick($event)"
                      />
                      @if (findings().length) {
                        <p class="type-meta text-muted-foreground">{{ t.pickHint }}</p>
                      }
                    </article>
                  }

                  <!-- [Texto corregido]: 🔊 (ServerAudioService vía aula-pronunciation-button) + Copiar + Usar en el editor -->
                  <!-- [2026-11-25 · pedido del usuario «quita el degradado morado, un solo tono»]: bg-tone-brand-soft plano (antes bg-gradient-soft) -->
                  <article class="surface flex min-w-0 flex-col bg-tone-brand-soft p-3">
                    <div class="mb-1 flex flex-wrap items-center gap-2">
                      <h2 class="title-section">{{ t.corrected }}</h2>
                      <span class="ml-auto flex items-center gap-1">
                        <aula-pronunciation-button [text]="r.corrected_text.slice(0, speakMax)" [language]="correctedIn() ?? 'en'" [label]="t.listen" />
                        <button type="button" class="btn btn-ghost btn-sm" [attr.aria-label]="t.copyLabel" [title]="t.copyLabel" (click)="copy()">
                          <aula-icon name="copy" /> {{ t.copy }}
                        </button>
                      </span>
                    </div>
                    <p class="flex-1 whitespace-pre-wrap break-words p-3 leading-8" [attr.lang]="correctedIn()">{{ r.corrected_text }}</p>
                    @if (r.corrected_text !== model().text) {
                      <button type="button" class="btn btn-outline btn-sm self-start" [attr.aria-label]="t.useCorrectedLabel" (click)="useCorrected()">
                        <aula-icon name="pen-line" /> {{ t.useCorrected }}
                      </button>
                    }
                    @if (status()) {
                      <p role="status" class="mt-2 type-meta font-semibold text-tone-brand">{{ status() }}</p>
                    }
                  </article>
                </div>

                <p class="type-meta text-muted-foreground">{{ i18n.fmt(t.model, { model: r.model_used, ms: r.latency_ms }) }}</p>
              }
            }
            @default {
              <p class="rounded-xl border border-dashed border-border p-4 text-muted-foreground">{{ t.emptyHint }}</p>
            }
          }
        </section>
      </div>
    </aula-card-page>
  `,
})
export default class WritingCorrectorPage {
  protected readonly i18n = inject(I18nService);
  protected readonly facade = inject(OwnLlmFacade);
  protected readonly levels = LEVELS;
  protected readonly languages = WRITING_LANGUAGES;
  protected readonly auto = AUTO;
  protected readonly max = MAX_TEXT;
  protected readonly speakMax = SPEAK_MAX;
  protected readonly tone = ERROR_TONE;
  // [rowTone · 2026-11-25]: tono por dimensión de calidad (Lookup Table) — marca, info, aviso y éxito → panel con color sin inventar colores nuevos (tokens tone-*)
  protected readonly rowTone = {
    spelling: { soft: 'border-l-tone-brand bg-tone-brand-soft/50', bar: 'bg-tone-brand', text: 'text-tone-brand' },
    grammar: { soft: 'border-l-tone-info bg-tone-info-soft/50', bar: 'bg-tone-info', text: 'text-tone-info' },
    register: { soft: 'border-l-tone-warning bg-tone-warning-soft/50', bar: 'bg-tone-warning', text: 'text-tone-warning' },
    lexicon: { soft: 'border-l-tone-success bg-tone-success-soft/50', bar: 'bg-tone-success', text: 'text-tone-success' },
  } as const;
  protected readonly selected = signal<number | null>(null); // Error activo (marca ↔ explicación)
  protected readonly status = signal(''); // «Texto copiado» y similares
  protected readonly filter = signal<ErrorType | null>(null); // [2026-11-22]: filtro de «Explicaciones» por tipo (null = todos)

  // [Signal Forms]: el modelo es un signal; `form()` crea el árbol de campos con sus reglas | mensajes reactivos al idioma
  protected readonly model = signal({
    text: '',
    language: AUTO as WritingLanguageOrAuto, // [2026-10-27]: «Detectar idioma» por defecto
    level: 'A2' as (typeof LEVELS)[number],
  });
  protected readonly f = form(this.model, (p) => {
    required(p.text, { message: () => this.i18n.t().ownLlm.minLength });
    minLength(p.text, 3, { message: () => this.i18n.t().ownLlm.minLength });
    maxLength(p.text, MAX_TEXT, {
      message: () => this.i18n.fmt(this.i18n.t().ownLlm.maxLength, { n: MAX_TEXT }),
    });
  });

  protected readonly words = computed(() => countWords(this.model().text));
  protected readonly markWords = markWords;
  // [score · 2026-11-06]: % de palabras sin error en el texto enviado | ponytail: 1 error = 1 palabra; ponderar por longitud del tramo si se queda corto
  protected readonly score = computed(() => {
    const n = countWords(this.facade.review()?.text ?? '');
    return n ? Math.max(0, Math.round(100 * (1 - this.findings().length / n))) : 100;
  });
  // [findings]: errores con posición válida y sin solapes (los mismos que se resaltan) → la lista y las marcas siempre cuadran
  protected readonly findings = computed(() => this.facade.review()?.findings ?? []);
  // [unitLabel · 2026-11-22 · diseño 15]: «1 alerta» / «3 avisos»; categorías sin unidad propia → «1 error» / «3 errores» | Función pura
  protected unitLabel(type: string, n: number): string {
    const t = this.i18n.t().ownLlm;
    const u = t.units[type];
    return u ? `${n} ${n === 1 ? u[0] : u[1]}` : n === 1 ? t.errorsOne : this.i18n.fmt(t.errorsCount, { n });
  }
  // [paragraphOf]: nº de párrafo (1…) donde empieza el error = líneas en blanco antes de `start` + 1 | `split` con regex (ES) | Función pura
  protected paragraphOf(text: string, start: number): number {
    return text.slice(0, start).split(/\n\s*\n/).length;
  }
  protected readonly showExplanations = computed(() => this.facade.correction.status() === 'success' && this.findings().length > 0); // `computed` (signals): la columna derecha existe solo con errores que explicar
  // [detected · Fix 2026-10-28]: solo mientras el selector siga en «Detectar idioma» → si el alumno elige otro a mano, la insignia no queda desfasada
  // [Fix 2026-11-02]: también mientras se escribe (antes solo tras «Corregir»)
  private readonly typedLanguage = signal<string | null>(null);
  protected readonly detected = computed(() => (this.model().language === AUTO ? (this.typedLanguage() ?? this.facade.correction.data()?.detected_language ?? null) : null));
  // [Debounce 400 ms]: detecta al dejar de escribir | `onCleanup` (effect): cancela el temporizador anterior
  private readonly detectWhileTyping = effect((onCleanup) => {
    const { text, language } = this.model();
    if (language !== AUTO || text.trim().length < 3) return this.typedLanguage.set(null);
    const timer = setTimeout(async () => this.typedLanguage.set(await this.facade.detect(text.slice(0, 500))), 400);
    onCleanup(() => clearTimeout(timer));
  });
  // [autoLevel · 2026-11-25 · pedido del usuario «el select Nivel MCER cambia solo según el texto a corregir»]: al dejar de escribir (700 ms) se estima el nivel
  // con el clasificador MCER (indicadores deterministas, sin LLM) y se ajusta el selector; el alumno puede cambiarlo a mano antes de «Corregir»
  // `effect` + `onCleanup` (Angular signals): debounce | `untracked`: escribir en el modelo no re-dispara el efecto por `level` | [Patrón]: Observer
  // `computed` (signals): texto e idioma por separado → cambiar el NIVEL no vuelve a disparar la estimación (sin bucle)
  private readonly typedText = computed(() => this.model().text);
  private readonly levelLang = computed(() => (this.model().language === AUTO ? this.detected() : this.model().language));
  private readonly autoLevel = effect((onCleanup) => {
    const text = this.typedText();
    const lang = this.levelLang();
    if (!lang || countWords(text) < 5) return;
    const timer = setTimeout(async () => {
      const level = await this.facade.estimateLevel(text.slice(0, 5000), lang);
      if (level && level !== untracked(this.model).level && (LEVELS as readonly string[]).includes(level)) untracked(() => this.model.update((m) => ({ ...m, level: level as (typeof LEVELS)[number] })));
    }, 700);
    onCleanup(() => clearTimeout(timer));
  });
  // [2026-11-06 · Texto borrado a mano]: área vacía (seleccionar todo + borrar) → fuera puntuación, explicaciones y texto corregido, igual que la ✕
  private readonly clearOnEmpty = effect(() => {
    if (this.model().text.trim()) return;
    untracked(() => {
      if (this.facade.correction.status() === 'idle') return;
      this.facade.reset();
      this.selected.set(null);
      this.status.set('');
    });
  });
  protected readonly correctedIn = computed(() => this.facade.correction.data()?.language ?? null);
  // [presentTypes]: leyenda solo con los tipos presentes, en el orden canónico | `flatMap` (ES2019): filtra y mapea a la vez
  protected readonly presentTypes = computed(() => {
    const counts = countByType(this.findings());
    return ERROR_TYPES.flatMap((key) => (counts[key] ? [{ key, n: counts[key] }] : []));
  });
  // [readingMinutes · 2026-11-22]: minutos de lectura ≈ palabras / 200 (mínimo 1 con texto) | `Math.ceil` (ES)
  protected readonly readingMinutes = computed(() => (this.words() ? Math.max(1, Math.ceil(this.words() / 200)) : 0));
  // [textError]: primer mensaje del campo, solo tras tocarlo (no se grita al usuario antes de escribir)
  protected readonly textError = computed(() => {
    const state = this.f.text();
    return state.touched() && state.invalid() ? (state.errors()[0]?.message ?? '') : '';
  });

  // ───────── [2026-11-24 · diseños 15 y 41] ─────────
  private readonly importer = inject(TextImportService);
  protected readonly accept = TEXT_IMPORT_ACCEPT;
  protected readonly editorStatus = signal(''); // Avisos de la barra del editor (pegar, adjuntar, copiar)
  // [highlight]: la capa de errores dentro del área solo si el texto del editor es EXACTAMENTE el corregido (si no, las posiciones no cuadran)
  protected readonly highlight = computed(() => {
    const rv = this.facade.review();
    return !!rv && rv.findings.length > 0 && rv.text === this.model().text;
  });
  // [markClass]: fondo + subrayado del tipo (+ anillo si es el error activo) | ERROR_TONE = Lookup Table compartida con <aula-marked-text>
  protected markClass(i: number): string {
    const tone = ERROR_TONE[this.findings()[i]?.type ?? 'grammar'];
    return tone.mark + (this.selected() === i ? ' ' + tone.active : '');
  }
  // [quality]: 4 dimensiones del análisis (función pura del dominio) sobre la revisión vigente
  protected readonly quoteParts = quoteParts; // [2026-11-24]: función pura del dominio expuesta a la plantilla
  protected readonly quality = computed(() => qualityReport(this.facade.review()?.text ?? '', this.findings()));
  // [counters]: Ortografía · Gramática · Puntuación · Estilo MCER (siempre los cuatro) | `tone`: tipo cuyo color lleva el punto
  protected readonly counters = computed(() => {
    const c = countByType(this.findings());
    const sum = (...k: ErrorType[]) => k.reduce((n, x) => n + (c[x] ?? 0), 0);
    return [
      { key: 'spelling', tone: 'spelling' as ErrorType, n: sum('spelling', 'capitalization', 'transcription') },
      { key: 'grammar', tone: 'grammar' as ErrorType, n: sum('grammar', 'article', 'word_order') },
      { key: 'punctuation', tone: 'punctuation' as ErrorType, n: sum('punctuation') },
      { key: 'style', tone: 'style' as ErrorType, n: sum('style', 'vocabulary') },
    ];
  });
  // [partial]: trozos que no se pudieron corregir (flag `partial:N` de mergeCorrections)
  protected readonly partial = computed(() => Number(this.facade.correction.data()?.flags.find((f) => f.startsWith('partial:'))?.split(':')[1] ?? 0));
  // [grade]: etiqueta de cada barra | Función pura
  protected grade(pct: number): string {
    const g = this.i18n.t().ownLlm.grade;
    return pct >= 97 ? g.excellent : pct >= 90 ? g.solid : pct >= 80 ? this.i18n.fmt(g.level, { level: this.model().level }) : g.improve;
  }
  protected pendingLabel(n: number): string {
    const t = this.i18n.t().ownLlm;
    return n === 0 ? t.pendingNone : n === 1 ? t.pendingOne : this.i18n.fmt(t.pendingMany, { n });
  }
  protected readonly lexiconHint = computed(() => {
    const g = this.quality().guiraud;
    const h = this.i18n.t().ownLlm.lexiconHint;
    return g >= 7 ? h.high : g >= 5 ? h.mid : h.low;
  });

  // [onCaret]: cursor o clic dentro de una palabra resaltada → su globo con Aplicar / Ignorar | `selectionStart` (DOM) del <textarea>
  protected onCaret(e: Event): void {
    const el = e.target;
    if (!this.highlight() || !(el instanceof HTMLTextAreaElement)) return;
    const pos = el.selectionStart;
    const i = this.findings().findIndex((f) => f.start !== null && f.end !== null && pos >= f.start && pos <= f.end);
    this.selected.set(i >= 0 ? i : null);
  }

  // [apply / ignore / applyAll]: reducers puros del dominio (acceptFinding, ignoreFinding, acceptAll) → nueva revisión + texto del editor
  protected apply(i: number): void {
    const rv = this.facade.review();
    if (!rv) return;
    const next = acceptFinding(rv, i);
    this.facade.review.set(next);
    this.model.update((m) => ({ ...m, text: next.text }));
    this.selected.set(null);
  }
  protected ignore(i: number): void {
    const rv = this.facade.review();
    if (rv) this.facade.review.set(ignoreFinding(rv, i));
    this.selected.set(null);
  }
  protected applyAll(): void {
    const rv = this.facade.review();
    if (!rv) return;
    const next = acceptAll(rv);
    this.facade.review.set(next);
    this.model.update((m) => ({ ...m, text: next.text }));
    this.selected.set(null);
  }

  // [Historial · deshacer/rehacer]: instantánea del texto 500 ms después de dejar de escribir | [Patrón]: Memento (pilas `past` / `future`)
  protected readonly past = signal<string[]>([]);
  protected readonly future = signal<string[]>([]);
  private committed = '';
  private readonly snapshot = effect((onCleanup) => {
    const text = this.model().text;
    const timer = setTimeout(() => {
      if (text === this.committed) return;
      const prev = this.committed;
      this.past.update((p) => [...p.slice(-49), prev]); // Máx. 50 pasos
      this.future.set([]);
      this.committed = text;
    }, 500);
    onCleanup(() => clearTimeout(timer));
  });
  protected undo(): void {
    const prev = this.past().at(-1);
    if (prev === undefined) return;
    this.past.update((p) => p.slice(0, -1));
    this.future.update((f) => [...f, this.model().text]);
    this.committed = prev;
    this.model.update((m) => ({ ...m, text: prev }));
  }
  protected redo(): void {
    const next = this.future().at(-1);
    if (next === undefined) return;
    this.future.update((f) => f.slice(0, -1));
    this.past.update((p) => [...p, this.model().text]);
    this.committed = next;
    this.model.update((m) => ({ ...m, text: next }));
  }

  // [paste]: Clipboard API (`readText`, contexto seguro + permiso) → se añade a lo escrito
  protected async paste(): Promise<void> {
    try {
      const clip = await navigator.clipboard.readText();
      this.model.update((m) => ({ ...m, text: `${m.text}${m.text && clip ? '\n' : ''}${clip}`.slice(0, MAX_TEXT) }));
      this.editorStatus.set('');
    } catch {
      this.editorStatus.set(this.i18n.t().ownLlm.pasteError);
    }
  }

  // [upload]: archivo → texto (Route Handler /api/media/extract-text de Next.js) → editor | `value = ''` permite volver a elegir el mismo archivo
  protected async upload(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const t = this.i18n.t().ownLlm;
    this.editorStatus.set(t.uploading);
    try {
      const lang = this.model().language === AUTO ? (this.detected() ?? 'en') : this.model().language;
      const { text } = await this.importer.fromFile(file, lang);
      this.model.update((m) => ({ ...m, text: text.trim().slice(0, MAX_TEXT) }));
      this.editorStatus.set('');
    } catch {
      this.editorStatus.set(t.uploadError);
    }
  }

  // [copyText]: texto del editor al portapapeles (Clipboard API)
  protected async copyText(): Promise<void> {
    const t = this.i18n.t().ownLlm;
    try {
      await navigator.clipboard.writeText(this.model().text);
      this.editorStatus.set(t.textCopied);
    } catch {
      this.editorStatus.set(t.copyError);
    }
  }

  // [pick]: clic en una marca → resalta y lleva el foco a su explicación | `scrollIntoView?.()` (encadenamiento opcional): jsdom no lo implementa
  protected pick(i: number): void {
    this.selected.set(i);
    const item = document.getElementById(`writing-finding-${i}`);
    item?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    item?.focus({ preventScroll: true });
  }

  // [clear]: vacía el editor Y el resultado (sin pasar por «Editar»)
  protected clear(): void {
    this.model.update((m) => ({ ...m, text: '' }));
    this.facade.reset();
    this.selected.set(null);
    this.status.set('');
  }

  // [useCorrected]: el texto corregido pasa al editor (se puede seguir escribiendo o volver a corregir)
  protected useCorrected(): void {
    const corrected = this.facade.correction.data()?.corrected_text;
    if (!corrected) return;
    this.model.update((m) => ({ ...m, text: corrected }));
    this.status.set(this.i18n.t().ownLlm.applied);
  }

  // [copy]: texto corregido del modelo | Clipboard API (contexto seguro)
  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.facade.correction.data()?.corrected_text ?? '');
      this.status.set(this.i18n.t().ownLlm.copied);
    } catch {
      this.status.set(this.i18n.t().ownLlm.copyError);
    }
  }

  // [onSubmit]: `submit()` (Signal Forms) marca todo como tocado y solo ejecuta la acción si el formulario es válido
  protected onSubmit(e: Event): void {
    e.preventDefault();
    if (this.facade.correction.loading()) return;
    void submit(this.f, async () => {
      // [2026-11-24]: el editor queda con el texto exacto enviado (sin espacios al borde) → la capa de errores cuadra con el área
      const text = this.model().text.trim();
      if (text !== this.model().text) this.model.update((m) => ({ ...m, text }));
      this.selected.set(null);
      this.filter.set(null);
      this.status.set('');
      await this.facade.correct({
        text,
        language: this.model().language,
        level: this.model().level,
      });
    });
  }
}
