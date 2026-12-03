import { ChangeDetectionStrategy, Component, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { MarkdownPipe } from '@features/help/presentation/pipes/markdown.pipe';
// [RichTextComponent · Molécula · 2026-11-30 · pedido del usuario «el campo Mensaje debe ser un Rich Text Editor (RTE)»]: barra de formato (negrita, título,
//   viñetas, lista numerada) sobre un <textarea> que guarda **Markdown** + «Vista previa» con el MarkdownPipe (marked + DOMPurify) → el texto se guarda
//   tal cual en la BD (sin HTML que sanear al recibirlo) y se pinta con formato donde se lee | espejo de `RichTextField` (Next.js)
//   [Patrón]: Atomic Design (molécula) + Two-way binding (`model`, Angular 17+) | [Principio]: SRP + Seguridad por defecto | [Paradigma]: Declarativo + Reactivo (signals)
//   [A11y]: `role="toolbar"` con botones nombrados (`aria-label` + `title`), `aria-pressed` en la vista previa, el campo conserva su <label for>
// ponytail: Markdown mínimo (lo que entiende el render de Next.js); si se pide color/tablas/enlaces, cambiar a un editor WYSIWYG (Tiptap) y sanear el HTML

export type RichFormat = 'bold' | 'heading' | 'bullet' | 'number';

// [applyRichFormat]: aplica el formato a la selección [start, end) y devuelve el texto nuevo y la selección resultante | Función pura (testeable)
export function applyRichFormat(text: string, start: number, end: number, kind: RichFormat): { text: string; start: number; end: number } {
  const sel = text.slice(start, end);
  if (kind === 'bold') {
    const inner = sel || 'texto';
    return { text: text.slice(0, start) + `**${inner}**` + text.slice(end), start: start + 2, end: start + 2 + inner.length };
  }
  // Formatos de línea: desde el inicio de la 1.ª línea seleccionada hasta el final de la última | `lastIndexOf`/`indexOf` (ES5)
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const toIdx = text.indexOf('\n', end);
  const to = toIdx < 0 ? text.length : toIdx;
  const lines = text.slice(from, to).split('\n');
  const prefixed = lines.map((l, i) => (kind === 'heading' ? '## ' : kind === 'bullet' ? '- ' : `${i + 1}. `) + l.replace(/^(#{1,4}\s+|[-*•]\s+|\d+[.)]\s+)/, ''));
  const block = prefixed.join('\n');
  return { text: text.slice(0, from) + block + text.slice(to), start: from, end: from + block.length };
}

@Component({
  selector: 'aula-rich-text',
  imports: [MarkdownPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overflow-hidden rounded-xl border border-border bg-card focus-within:ring-2 focus-within:ring-ring">
      <div role="toolbar" [attr.aria-label]="toolbarLabel()" class="flex flex-wrap items-center gap-1 border-b border-border bg-muted/50 p-1">
        @for (b of buttons; track b.kind) {
          <button type="button" class="btn btn-ghost btn-sm min-w-8 px-2 font-bold" [attr.aria-label]="b.label" [title]="b.label" [disabled]="preview()" (click)="format(b.kind)">{{ b.glyph }}</button>
        }
        <button type="button" class="btn btn-ghost btn-sm ml-auto" [attr.aria-pressed]="preview()" (click)="preview.set(!preview())">{{ preview() ? 'Editar' : 'Vista previa' }}</button>
      </div>
      @if (preview()) {
        <div class="rich-text min-h-24 p-3 text-sm" [innerHTML]="value() | aulaMarkdown"></div>
      } @else {
        <textarea #area [id]="inputId()" class="block min-h-24 w-full resize-y border-0 bg-transparent p-3 text-sm outline-none" [rows]="rows()" [attr.maxlength]="maxLength()"
          [required]="required()" [attr.aria-invalid]="invalid() || null" [value]="value()" (input)="value.set($any($event.target).value)"></textarea>
      }
    </div>
  `,
})
export class RichTextComponent {
  readonly value = model(''); // `model` (Angular): [(value)] de doble sentido
  readonly inputId = input(''); // id del <textarea> (para el <label for>)
  readonly rows = input(5);
  readonly maxLength = input<number | null>(null);
  readonly required = input(false);
  readonly invalid = input(false);
  readonly toolbarLabel = input('Formato del texto');
  protected readonly preview = signal(false);
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');
  protected readonly buttons: readonly { kind: RichFormat; glyph: string; label: string }[] = [
    { kind: 'bold', glyph: 'B', label: 'Negrita' },
    { kind: 'heading', glyph: 'H', label: 'Título' },
    { kind: 'bullet', glyph: '•', label: 'Lista con viñetas' },
    { kind: 'number', glyph: '1.', label: 'Lista numerada' },
  ];

  // [format]: aplica el formato a lo seleccionado y deja la selección sobre el resultado | `setSelectionRange` (DOM)
  protected format(kind: RichFormat): void {
    const el = this.area()?.nativeElement;
    if (!el) return;
    const r = applyRichFormat(this.value(), el.selectionStart, el.selectionEnd, kind);
    this.value.set(r.text);
    el.value = r.text;
    el.focus();
    el.setSelectionRange(r.start, r.end);
  }
}
