import { ChangeDetectionStrategy, Component, inject, input, OnDestroy, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n/i18n.service';
import { liveDictationSupported } from '@core/audio/server-speech';
import { speechLocale } from '@core/audio/speech-synthesis.service';
import { IconComponent } from '../icon/icon.component';
// [DictationButtonComponent · Átomo · 2026-11-24]: micrófono DENTRO del campo de los chats (Tutor IA, chat rápido y Guía/Soporte) → Web Speech API escribe lo dictado
// Antes el dictado vivía solo en la página del tutor y el chat bot no tenía micrófono → un átomo para todos | [Patrón]: Atomic Design + Observer (`output`) | [Principio]: DRY + SRP
// [Progressive Enhancement]: sin SpeechRecognition (Firefox) no se pinta nada · [A11y]: `aria-pressed` + nombre accesible y `title` (tooltip) según el estado

// [Recognizer]: forma mínima de SpeechRecognition (TypeScript no la declara) → sin `any`
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

@Component({
  selector: 'aula-dictation-button',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (supported) {
      @let t = i18n.t().assistant;
      <button
        type="button"
        class="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-tone-danger-soft aria-pressed:text-tone-danger"
        [attr.aria-pressed]="on()"
        [attr.aria-label]="on() ? t.dictateStop : t.dictate"
        [title]="on() ? t.dictateStop : t.dictate"
        (click)="toggle()"
      >
        <aula-icon [name]="on() ? 'square' : 'mic'" [size]="16" />
      </button>
    }
  `,
})
export class DictationButtonComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  readonly lang = input('es'); // Idioma del reconocimiento (BCP-47 o ISO 639-1)
  readonly heard = output<string>(); // Texto reconocido → quien lo usa lo AÑADE a lo escrito
  // [alternatives · 2026-11-29]: TODAS las hipótesis del motor (la 1.ª es `heard`) → un ejercicio puede aceptar la palabra si aparece en cualquiera
  //   (p. ej. «Will» oído como «Spiel» en la 1.ª hipótesis y «will» en la 2.ª) | `output` (Angular) | [Patrón]: Observer
  readonly alternatives = output<readonly string[]>();
  protected readonly supported = liveDictationSupported();
  protected readonly on = signal(false);
  private rec: Recognizer | null = null;

  // [toggle]: empieza o termina el dictado | `globalThis` (ES2020): SpeechRecognition o el prefijo webkit de Chrome/Edge
  protected toggle(): void {
    if (this.on()) return this.halt();
    globalThis.speechSynthesis?.cancel(); // [Fix 2026-11-27]: si Aula está hablando, el micrófono la oiría a ella (o Chrome no arranca el reconocimiento)
    this.listen(true);
  }

  // [listen · 2026-11-27 · «el micrófono a veces no toma mi voz»]: Chrome cortaba el dictado al primer silencio (`no-speech`) sin texto
  //   → resultados parciales (`interimResults`) que se conservan y se entregan al terminar + UN reintento automático si no oyó nada
  //   [Patrón]: Bounded Retry | `SpeechRecognition` (Web Speech API) | [Principio]: Fail-soft
  private listen(retry: boolean): void {
    const g = globalThis as unknown as Record<string, unknown>;
    const Ctor = (g['SpeechRecognition'] ?? g['webkitSpeechRecognition']) as new () => Recognizer;
    const r = new Ctor();
    r.lang = speechLocale(this.lang()); // [2026-11-29]: BCP-47 con región (de-DE, en-US…) → reconoce el idioma de la canción/ejercicio
    r.interimResults = true; // Lo dicho llega mientras se habla (no se pierde si el motor corta antes del «final»)
    r.continuous = false;
    r.maxAlternatives = 5; // [2026-11-29]: hasta 5 hipótesis por frase (Web Speech API)
    let said = '';
    let alts: string[] = [];
    let silent = false;
    r.onresult = (e) => {
      said = Array.from(e.results, (x) => x[0]?.transcript ?? '').join(' ').trim();
      // `flatMap` (ES2019): todas las hipótesis de cada tramo, sin vacías
      alts = Array.from(e.results).flatMap((x) => Array.from(x, (h) => h.transcript.trim())).filter(Boolean);
    };
    r.onerror = (e) => (silent = e.error === 'no-speech' || e.error === 'aborted');
    r.onend = () => {
      if (said) {
        this.alternatives.emit([said, ...alts]);
        this.heard.emit(said);
      }
      else if (silent && retry && this.rec === r) return this.listen(false); // Segundo intento: el alumno tardó en empezar a hablar
      this.on.set(false);
    };
    this.rec = r;
    this.on.set(true);
    try {
      r.start();
    } catch {
      this.on.set(false); // `InvalidStateError`: ya había otro reconocimiento activo
    }
  }

  // [halt]: parada pedida por el usuario (o al cerrar) → sin reintento (`rec` deja de ser el vigente)
  private halt(): void {
    const r = this.rec;
    this.rec = null;
    r?.stop();
    this.on.set(false);
  }

  // [OnDestroy]: apaga el micrófono si se cierra el chat mientras se dicta
  ngOnDestroy(): void {
    this.halt();
  }
}
