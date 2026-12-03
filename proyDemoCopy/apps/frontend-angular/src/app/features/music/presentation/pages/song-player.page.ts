import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { ReturnLinkComponent } from '@core/layout/return-to';
import { I18nService } from '@core/i18n/i18n.service';
import { LevelTintDirective } from '@shared/ui/atoms/level-tint/level-tint.directive';
import { SpinnerComponent } from '@shared/ui/atoms/spinner/spinner.component';
import { DictationButtonComponent } from '@shared/ui/atoms/dictation-button/dictation-button.component'; // [2026-11-24]: dictar la palabra que falta
import { AvatarStageComponent } from '@shared/ui/organisms/avatar-stage/avatar-stage.component';
import { SyncedTranscriptComponent } from '@shared/ui/organisms/synced-transcript/synced-transcript.component';
import { CardPageTemplate } from '@shared/ui/templates/card-page.template';
import { sungWords } from '@shared/ui/organisms/synced-transcript/transcript-line.model'; // [Karaoke · 2026-11-23]: palabras ya cantadas (función pura compartida con la letra)
import { MusicFacade } from '../../application/music.facade';
import { SongPlayerFacade } from '../../application/song-player.facade';
import { gapAnswerOk, gapHeardOk, lyricGap } from '../../domain/models/music'; // [2026-11-24]: «Completa la letra» (funciones puras)
import { AudioControlsComponent } from '../components/audio-controls.component';
import { SongPracticeComponent } from '../components/practice-link.component';
// [SongPlayerPage · Presentación · Sprint 9.8 · RF-117/RF-118/RF-119]: /musica/cancion/:id — el avatar «canta» con la pista mientras la letra original con IPA y la traducción al español se muestran lado a lado y se resalta la línea que suena; repetir verso y 0,75x | [Patrón]: Container (smart) + Facade (SongPlayerFacade) + Observer (eventos del <audio>) | [Principio]: SRP + DRY (AvatarStage y SyncedTranscript compartidos) | [Paradigma]: Declarativo + Reactivo
// [A11y]: el <audio> nativo queda disponible (controles propios + teclado) · la letra sigue la canción y el seguimiento se puede apagar · [Responsive]: avatar arriba en móvil, a la izquierda desde lg

@Component({
  selector: 'aula-song-player-page',
  imports: [
    ReturnLinkComponent,
    CardPageTemplate,
    SpinnerComponent,
    LevelTintDirective,
    AvatarStageComponent,
    SyncedTranscriptComponent,
    AudioControlsComponent,
    SongPracticeComponent,
    DictationButtonComponent,
  ],
  providers: [SongPlayerFacade],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let tx = i18n.t().music;
    @let song = music.song.data();
    <aula-card-page
      [heading]="song?.title ?? tx.title"
      [headingLang]="song?.language ?? ''"
      [headingIpa]="song?.titleIpa ?? ''"
      [headingTranslation]="song?.titleTranslation ?? ''"
      [tight]="true"
      [headingAside]="song?.artist ?? ''"
      [subtitle]="song ? i18n.languageName(song.language) + ' · ' + song.level : ''"
    >
      <aula-return-link pageBack fallback="/musica" [label]="tx.back" />
      <!-- [2026-11-10 · «sáquelo del contenedor»]: las 3 prácticas en SU contenedor, encima del de avatar, vídeo y letra (slot pageActions = fuera de la tarjeta) -->
      @if (song?.status === 'published') {
        <section pageActions class="w-full space-y-2 rounded-2xl border border-border bg-card p-3 shadow-sm" aria-labelledby="song-practice">
          <div>
            <h2 id="song-practice" class="title-section">{{ tx.practice.section }}</h2>
            <p class="type-meta text-muted-foreground">{{ tx.practice.subtitle }}</p>
          </div>
          <aula-song-practice [songId]="id()!" />
        </section>
      } <!-- [2026-10-25]: con ?volver= regresa a Gestión → Actividades -->
      @switch (music.song.status()) {
        @case ('loading') {
          <aula-spinner [label]="i18n.t().common.loading" />
        }
        @case ('error') {
          <p role="alert" class="text-tone-danger">{{ music.song.error() }}</p>
        }
      }
      <!-- El <audio> existe siempre (la fachada se conecta una vez); sin audio se oculta y se avisa -->
      <audio
        #audio
        class="hidden"
        preload="metadata"
        [attr.src]="song?.audioKey ? music.audioUrl(id()!) : null"
      ></audio>
      <!-- [Fix 2026-11-26 · «el vídeo no se pausa en el hueco»]: [attr.src] (Angular) QUITA el atributo con null; [src]="null" dejaba audio.src = ".../null" (verdadero)
           y pause()/resume() mandaban la orden al <audio> oculto en vez de al vídeo de YouTube -->
      @if (song) {
        <!-- [2026-11-05 · Escenario]: avatar (con micrófono y notas) + vídeo/controles en UN contenedor estrecho y uniforme; la letra debajo a todo el ancho -->
        <!-- [2026-11-05 · Distribución]: escenario (avatar arriba + vídeo) en una columna de ~26rem fija al desplazar · letra a la derecha | apilado en móvil -->
        <!-- [2026-11-06]: escenario más ancho (26rem → 36rem) → el vídeo ya no queda diminuto -->
        <!-- [2026-11-06]: menos relleno y la letra con la MISMA altura que el escenario (lg: columna derecha relativa + letra absoluta que la llena; se desplaza dentro) -->
        <div class="grid gap-3 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]" [aulaLevel]="song.level">
          <!-- [2026-11-09 · «¿qué pasó con el contenedor?»]: UN solo contenedor (la tarjeta de la página) con avatar+vídeo y la letra; sin tarjetas anidadas, separadas por una línea · poco relleno lateral -->
          <!-- [2026-11-10]: avatar + vídeo en un contenedor como el de la letra · lg:mt-12 = alto de la barra «Seguir la canción» → bordes de arriba y abajo alineados -->
          <div class="grid content-start gap-2 rounded-xl border border-border bg-card p-2 lg:mt-12">
            <div class="flex flex-col items-center gap-2">
              <aula-avatar-stage
                [state]="player.avatar()"
                [level]="player.lipSync.level()"
                [labels]="i18n.t().media.avatar"
                [size]="96"
                [microphone]="true"
                [micOn]="player.sing()"
                [micLabel]="(player.sing() ? tx.player.voiceOn : tx.player.voiceOff) + ' · ' + tx.player.voiceNote"
                (micToggle)="player.sing.set(!player.sing())"
                name="Aula"
              />
            </div>
            <div class="min-w-0 space-y-2">
              @if (song.audioKey) {
                <aula-audio-controls
                  [labels]="tx.player"
                  [playing]="player.state() === 'singing'"
                  [looping]="player.loop() !== null"
                  [canRepeat]="player.timed() && player.current() >= 0"
                  [rate]="player.rate()"
                  [time]="player.time()"
                  [duration]="player.duration()"
                  (playToggle)="player.toggle()"
                  (repeat)="player.repeat()"
                  (rateChange)="player.setRate($event)"
                />
              } @else if (embed(); as src) {
                <!-- [2026-11-03]: reproductor OFICIAL del servicio (YouTube, Spotify…) · [2026-11-05]: en YouTube la letra sigue al vídeo (enablejsapi + postMessage) -->
                <iframe
                  #embedFrame
                  class="w-full rounded-xl border border-border"
                  [class.aspect-video]="!compact(song.embedUrl)"
                  [style.height.px]="compact(song.embedUrl) ? 160 : null"
                  [src]="src"
                  [title]="song.title"
                  allow="autoplay; encrypted-media; clipboard-write; picture-in-picture; fullscreen"
                  referrerpolicy="strict-origin-when-cross-origin"
                ></iframe>
              } @else {
                <p class="rounded-xl bg-tone-warning-soft p-3 text-tone-warning">
                  {{ tx.player.noAudio }}
                </p>
                <button type="button" class="btn btn-primary self-start" (click)="player.singAll()">
                  {{ player.state() === 'singing' ? tx.player.stopSinging : tx.player.singLyrics }}
                </button>
              }
              <!-- [2026-11-06 · Sincronía]: la letra va antes/después que la voz → ajuste de ± 0,5 s (o pulsar el verso que suena) -->
              <!-- [2026-11-09]: el ajuste solo aparece cuando los tiempos son APROXIMADOS (sin tiempos de la voz); con tiempos reales sobra -->
              @if (!player.timed() && player.lines().length && (song.audioKey || embed())) {
                <details class="rounded-xl bg-muted/60 p-2 type-meta">
                  <summary class="cursor-pointer font-semibold">{{ tx.player.syncAdjust }}</summary>
                  <p class="mt-1 text-muted-foreground">{{ tx.player.syncHint }}</p>
                  <div class="mt-1 flex flex-wrap items-center gap-1" role="group" [attr.aria-label]="tx.player.syncAdjust">
                    <button type="button" class="btn btn-outline btn-sm" (click)="player.nudge(-0.5)">{{ tx.player.syncEarlier }}</button>
                    <button type="button" class="btn btn-outline btn-sm" (click)="player.nudge(0.5)">{{ tx.player.syncLater }}</button>
                    @if (player.offset() !== 0) {
                      <button type="button" class="btn btn-ghost btn-sm" (click)="player.offset.set(0)">{{ tx.player.syncReset }}</button>
                    }
                  </div>
                </details>
              }
              <p class="type-meta text-muted-foreground">© {{ license() }}</p>
            </div>
          </div>
          <div class="flex min-h-[24rem] min-w-0 flex-col gap-2 lg:relative lg:min-h-0">
            <div class="flex min-h-0 flex-1 flex-col gap-2 lg:absolute lg:inset-0">
            <!-- [Modo de aprendizaje · 2026-11-23 · diseño 38.4]: «Letra completa | Karaoke» · role="radiogroup" + aria-checked (no solo color) -->
            <div class="flex flex-wrap items-center gap-2">
              <span class="title-overline text-muted-foreground" id="song-mode">{{ tx.player.modeLabel }}</span>
              <div role="radiogroup" aria-labelledby="song-mode" class="inline-flex rounded-xl border border-border bg-muted p-0.5">
                @for (m of modes; track m) {
                  <button
                    type="button"
                    role="radio"
                    class="btn btn-sm"
                    [class.btn-primary]="mode() === m"
                    [class.btn-ghost]="mode() !== m"
                    [attr.aria-checked]="mode() === m"
                    (click)="mode.set(m)"
                  >{{ m === 'karaoke' ? tx.player.modeKaraoke : m === 'fill' ? tx.player.modeFill : tx.player.modeLyrics }}</button>
                }
              </div>
            </div>
            @if (song.audioKey && !player.timed()) {
              <p class="type-meta text-muted-foreground">ℹ {{ tx.player.noTiming }}</p>
            }
            @if (mode() === 'karaoke') {
              <!-- [Karaoke · 2026-11-23]: verso que suena en grande, palabra a palabra (cantadas = fondo de marca; la actual además subrayada) + IPA + traducción + el siguiente verso
                   Datos de la BD (líneas de la canción con tiempos y wordTiming) · aria-live="polite" anuncia el verso nuevo -->
              <section class="flex min-h-[16rem] flex-1 flex-col justify-center gap-3 rounded-xl border border-border bg-card p-4 text-center" aria-live="polite" [attr.aria-label]="tx.player.modeKaraoke">
                @if (karaoke(); as k) {
                  <p class="text-2xl font-extrabold leading-relaxed sm:text-3xl" [attr.lang]="song.language">
                    @for (w of k.words; track $index) {
                      <span class="rounded px-1 transition-all duration-150" [class]="$index < k.sung - 1 ? 'bg-primary text-white' : $index === k.sung - 1 ? 'bg-primary text-white underline decoration-4 underline-offset-4' : ''" [attr.aria-current]="$index === k.sung - 1 ? 'true' : null">{{ w }}</span>{{ ' ' }}
                    }
                  </p>
                  @if (k.line.ipa) {
                    <p class="font-mono text-muted-foreground" [attr.lang]="song.language + '-fonipa'">/{{ k.line.ipa }}/</p>
                  }
                  @if (k.line.translation) {
                    <p class="text-lg text-muted-foreground" lang="es">{{ k.line.translation }}</p>
                  }
                  @if (k.next; as n) {
                    <p class="mt-2 border-t border-border pt-2 type-meta text-muted-foreground"><b>{{ tx.player.karaokeNext }}:</b> <span [attr.lang]="song.language">{{ n.text }}</span></p>
                  }
                } @else {
                  <p class="text-muted-foreground">{{ tx.player.karaokeIdle }}</p>
                }
              </section>
            } @else if (mode() === 'fill') {
              <!-- [Completa la letra · 2026-11-24 · pedido del usuario]: la canción suena; en cada verso con hueco (lyricGap, dominio) se DETIENE al terminarlo
                   y solo sigue cuando el alumno escribe o dicta (Web Speech API) la palabra que falta | datos = las líneas de la canción en la BD | aria-live anuncia la pausa -->
              <section class="flex min-h-[16rem] flex-1 flex-col justify-center gap-3 rounded-xl border border-border bg-card p-4 text-center" aria-live="polite" [attr.aria-label]="tx.player.modeFill">
                <p class="type-meta font-semibold text-tone-brand">{{ i18n.fmt(tx.player.fillScore, { ok: solved().size, n: gapCount() }) }}</p>
                @if (fillLine(); as f) {
                  <p class="text-2xl font-extrabold leading-relaxed sm:text-3xl" [attr.lang]="song.language">
                    @for (w of f.words; track $index) {
                      @if (f.gap && $index === f.gap.at && !f.done) {
                        <span class="mx-1 inline-block min-w-20 border-b-4 border-dashed border-primary text-primary" [attr.aria-label]="tx.player.fillPlaceholder">&nbsp;?&nbsp;</span>
                      } @else {
                        <!-- [2026-11-25 · pedido del usuario «no tiene los marcadores del texto»]: MISMO resaltado palabra a palabra que el Karaoke (cantadas = fondo de marca) -->
                        <span class="rounded px-1 transition-all duration-150" [class]="f.gap && $index === f.gap.at ? 'bg-tone-success-soft text-tone-success' : $index < f.sung ? 'bg-primary text-white' : ''" [attr.aria-current]="$index === f.sung - 1 ? 'true' : null">{{ w }}</span>
                      }{{ ' ' }}
                    }
                  </p>
                  <!-- La IPA del verso con hueco se oculta hasta resolverlo (delataría la palabra) -->
                  @if (f.line.ipa && (!f.gap || f.done)) {
                    <p class="font-mono text-muted-foreground" [attr.lang]="song.language + '-fonipa'">/{{ f.line.ipa }}/</p>
                  }
                  @if (f.line.translation) {
                    <p class="text-lg text-muted-foreground" lang="es">{{ f.line.translation }}</p>
                  }
                  <!-- [2026-11-25 · «no tiene los marcadores del texto»]: marcador de posición (verso n de N + barra) y el verso siguiente, como en el Karaoke
                       (el hueco del siguiente también se oculta) | role="progressbar" (ARIA): el avance se anuncia, no depende del color -->
                  <div class="mx-auto flex w-full max-w-md items-center gap-2 type-meta text-muted-foreground">
                    <span class="tabular-nums">{{ f.index + 1 }} / {{ player.lines().length }}</span>
                    <span class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" [attr.aria-valuenow]="f.index + 1" aria-valuemin="1" [attr.aria-valuemax]="player.lines().length" [attr.aria-label]="tx.player.modeFill">
                      <span class="block h-full rounded-full bg-primary" [style.width.%]="(100 * (f.index + 1)) / player.lines().length"></span>
                    </span>
                  </div>
                  @if (f.next; as n) {
                    <p class="border-t border-border pt-2 type-meta text-muted-foreground"><b>{{ tx.player.karaokeNext }}:</b> <span [attr.lang]="song.language">{{ n }}</span></p>
                  }
                } @else {
                  <p class="text-muted-foreground">{{ tx.player.fillIdle }}</p>
                }
                <!-- [Fix 2026-11-25 · «no sale el input»]: el campo aparece en cuanto suena un verso con hueco (no solo tras la pausa) -->
                @if (answerAt() !== null) {
                  <form class="mx-auto flex w-full max-w-md flex-col gap-2" (submit)="$event.preventDefault(); check()" novalidate>
                    @if (blocked() !== null) {
                      <p role="status" class="font-semibold text-tone-warning">{{ tx.player.fillPaused }}</p>
                    }
                    <div class="flex gap-2">
                      <span class="relative min-w-0 flex-1">
                        <input class="control h-10 w-full pr-11" autocomplete="off" [attr.lang]="song.language" [placeholder]="tx.player.fillPlaceholder" [attr.aria-label]="tx.player.fillPlaceholder" [value]="typed()" (input)="typed.set($any($event.target).value); autoCheck()" />
                        <aula-dictation-button class="absolute right-1 top-1" [lang]="song.language" (alternatives)="checkHeard($event)" />
                      </span>
                      <button type="submit" class="btn btn-primary h-10">{{ tx.player.fillCheck }}</button>
                    </div>
                    @if (fillMsg(); as msg) {
                      <p role="alert" class="text-sm font-semibold" [class]="msg.ok ? 'text-tone-success' : 'text-tone-danger'">{{ msg.ok ? tx.player.fillCorrect : tx.player.fillRetry }}</p>
                    }
                    <div class="flex flex-wrap justify-center gap-2">
                      @if (blocked() !== null) {
                        <button type="button" class="btn btn-outline btn-sm" (click)="repeatGap()">{{ tx.player.fillRepeat }}</button>
                      }
                      @if (blocked() !== null && tries() >= 2 && fillLine()?.gap; as g) {
                        <span class="type-meta text-muted-foreground">{{ i18n.fmt(tx.player.fillHint, { letter: g.answer.charAt(0), n: g.answer.length }) }}</span>
                        <button type="button" class="btn btn-ghost btn-sm" (click)="reveal()">{{ tx.player.fillReveal }}</button>
                      }
                    </div>
                  </form>
                }
              </section>
            } @else {
            <aula-synced-transcript
              class="min-h-0 flex-1"
              [fill]="true"
              [lines]="player.lines()"
              [language]="song.language"
              [current]="player.current()"
              [progress]="player.progress()"
              [follow]="player.follow()"
              [seekable]="(!!song.audioKey || !!embed()) && player.lines().length > 0 && player.lines()[0].start != null"
              [labels]="i18n.t().media.transcript"
              (seek)="song.audioKey ? player.seekLine($event) : player.alignTo($event)"
              (followChange)="player.follow.set($event)"
            />
            }
            </div>
          </div>
        </div>
      }
    </aula-card-page>
  `,
})
export default class SongPlayerPage {
  protected readonly i18n = inject(I18nService);
  protected readonly music = inject(MusicFacade);
  protected readonly player = inject(SongPlayerFacade);
  readonly id = input<string>(); // /musica/cancion/:id (el router lo rellena con withComponentInputBinding)
  // [Modo · 2026-11-23]: ?modo=karaoke abre directo el karaoke | `linkedSignal` (Angular): estado local que se reinicia si cambia la URL
  readonly modo = input<string>();
  protected readonly modes = ['lyrics', 'karaoke', 'fill'] as const; // [2026-11-24]: + «Completa la letra»
  protected readonly mode = linkedSignal<'lyrics' | 'karaoke' | 'fill'>(() => (this.modo() === 'karaoke' || this.modo() === 'fill' ? this.modo() as 'karaoke' | 'fill' : 'lyrics'));
  // [Completa la letra · 2026-11-24]: huecos por verso · versos resueltos · verso en pausa · intentos y respuesta | `signal` (Angular)
  protected readonly gaps = computed(() => this.player.lines().map((l, i) => lyricGap(l.text, i)));
  protected readonly gapCount = computed(() => this.gaps().filter(Boolean).length);
  protected readonly solved = signal<ReadonlySet<number>>(new Set());
  // [revealed · 2026-11-29 · «se quedó bloqueada la actividad»]: versos cuya palabra se mostró (no suman al marcador) → ya no vuelven a pausar la canción
  //   (antes «Mostrar la palabra y seguir» reanudaba y el mismo verso se volvía a bloquear al instante) | `signal` (Angular)
  private readonly revealed = signal<ReadonlySet<number>>(new Set());
  private done(i: number): boolean {
    return this.solved().has(i) || this.revealed().has(i);
  }
  protected readonly blocked = signal<number | null>(null);
  protected readonly typed = signal('');
  protected readonly tries = signal(0);
  protected readonly fillMsg = signal<{ ok: boolean } | null>(null);
  // [fillLine]: el verso en pausa (si lo hay) o el que suena, con su hueco y si ya se resolvió
  protected readonly fillLine = computed(() => {
    const i = this.blocked() ?? this.player.current();
    const line = this.player.lines()[i];
    if (!line) return null;
    const gap = this.gaps()[i] ?? null;
    const words = gap?.words ?? line.text.split(/\s+/).filter(Boolean);
    // [sung · 2026-11-25]: palabras ya cantadas del verso que suena (en pausa por hueco = todo el verso hasta el hueco) | `sungWords` (función pura compartida con el Karaoke)
    const sung = this.blocked() !== null ? (gap?.at ?? words.length) : sungWords(words, this.player.progress() ?? 0, line.wordTiming);
    // [next · 2026-11-25]: verso siguiente con su hueco tapado («___») si aún no se resolvió | `map` (ES5) sobre sus palabras
    const ng = this.gaps()[i + 1];
    const nextLine = this.player.lines()[i + 1];
    const next = nextLine ? (ng && !this.done(i + 1) ? ng.words.map((w, k) => (k === ng.at ? '___' : w)).join(' ') : nextLine.text) : null;
    return { line, gap, words, sung, index: i, next, done: this.done(i) };
  });
  // [karaoke]: verso actual, palabras, cuántas ya sonaron y el siguiente | `computed` (Angular): se recalcula con el tiempo del audio | [Paradigma]: Reactivo
  protected readonly karaoke = computed(() => {
    const lines = this.player.lines();
    const line = lines[this.player.current()];
    if (!line) return null;
    const words = line.text.split(/\s+/).filter(Boolean);
    return { line, words, next: lines[this.player.current() + 1] ?? null, sung: sungWords(words, this.player.progress() ?? 0, line.wordTiming) };
  });
  private readonly audio = viewChild.required<ElementRef<HTMLAudioElement>>('audio');
  private readonly embedFrame = viewChild<ElementRef<HTMLIFrameElement>>('embedFrame');
  private readonly sanitizer = inject(DomSanitizer);
  // [embed · 2026-11-03]: reproductor oficial si no hay archivo | `bypassSecurityTrustResourceUrl`: seguro porque SongSchema solo deja pasar orígenes de EMBED_ORIGINS
  // [Fix 2026-11-26]: primero la URL como TEXTO (las cadenas iguales no notifican) → el iframe ya no se recarga cada vez que la señal de la canción
  //   se vuelve a emitir con los mismos datos (la recarga cortaba el tiempo de YouTube: sin marcadores ni pausa en el hueco) | `computed` (signals)
  private readonly embedUrl = computed(() => {
    const s = this.music.song.data();
    if (!s || s.audioKey || !s.embedUrl) return null;
    let url = s.embedUrl;
    // YouTube: `enablejsapi=1` + `origin` → el iframe informa del tiempo por postMessage (letra sincronizada)
    if (/youtube(-nocookie)?\.com\/embed\//.test(url) && !/[?&]enablejsapi=/.test(url))
      url += (url.includes('?') ? '&' : '?') + 'enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    return url;
  });
  protected readonly embed = computed(() => {
    const url = this.embedUrl();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });

  // [check]: palabra correcta → se marca, se quita la pausa y la canción sigue | incorrecta → +1 intento (a los 2 aparece la pista)
  protected check(): void {
    const i = this.answerAt(); // [2026-11-25]: el verso en pausa o, si suena, el actual (se puede responder sin esperar la pausa)
    const gap = i === null ? null : this.gaps()[i];
    if (i === null || !gap) return;
    if (!gapAnswerOk(this.typed(), gap)) this.fail();
    else this.accept(i);
  }

  // [checkHeard · 2026-11-29]: respuesta DICTADA → se acepta si la palabra está en cualquiera de las hipótesis del micrófono (con tolerancia)
  //   y en el campo queda lo que se oyó | `gapHeardOk` (dominio, función pura)
  protected checkHeard(heard: readonly string[]): void {
    const i = this.answerAt();
    const gap = i === null ? null : this.gaps()[i];
    if (i === null || !gap) return;
    this.typed.set(heard[0] ?? '');
    if (gapHeardOk(heard, gap)) this.accept(i);
    else this.fail();
  }

  // [fail]: +1 intento (a los 2 aparece la pista y «Mostrar la palabra») | [Principio]: DRY (escrito y dictado)
  private fail(): void {
    this.tries.update((n) => n + 1);
    this.fillMsg.set({ ok: false });
  }

  // [accept]: verso `i` resuelto → marcador, mensaje y, si estaba en pausa, la canción sigue
  private accept(i: number): void {
    this.solved.update((s) => new Set(s).add(i)); // Set nuevo → la signal notifica el cambio (inmutable)
    this.fillMsg.set({ ok: true });
    this.typed.set('');
    if (this.blocked() !== null) {
      this.blocked.set(null);
      this.player.resume(); // Solo se reanuda si estaba en pausa por el hueco
    }
  }

  // [block · 2026-11-25]: pausa la canción en el verso `i` y deja el campo limpio para la palabra que falta | [Principio]: DRY (pausa al llegar al hueco y al pasar de verso)
  private block(i: number): void {
    this.player.pause();
    this.blocked.set(i);
    this.typed.set('');
    this.tries.set(0);
    this.fillMsg.set(null);
  }

  // [autoCheck · 2026-11-25 · «cuando escribe de forma correcta se debe activar automáticamente»]: palabra correcta al escribir → se acepta y la canción sigue sola
  //   (sin pulsar «Comprobar»); lo incorrecto no se marca mientras escribe (solo al enviar) | `gapAnswerOk` (dominio, función pura)
  protected autoCheck(): void {
    const i = this.answerAt();
    const gap = i === null ? null : this.gaps()[i];
    if (gap && gapAnswerOk(this.typed(), gap)) this.check();
  }

  // [answerAt · 2026-11-25]: índice del verso al que responde el campo → el bloqueado o el que suena si tiene hueco sin resolver | `null` = nada que responder
  protected readonly answerAt = computed<number | null>(() => {
    const i = this.blocked() ?? this.player.current();
    return i >= 0 && this.gaps()[i] && !this.solved().has(i) ? i : null;
  });

  // [resetFill · 2026-11-29]: marcador, palabras mostradas, pausa y campo a cero | [Principio]: DRY (canción nueva, fin y vuelta al inicio)
  private resetFill(): void {
    this.solved.set(new Set());
    this.revealed.set(new Set());
    this.blocked.set(null);
    this.typed.set('');
    this.tries.set(0);
    this.fillMsg.set(null);
  }

  // [reveal]: muestra la palabra (no suma al marcador) y continúa
  protected reveal(): void {
    const i = this.blocked();
    const gap = i === null ? null : this.gaps()[i];
    if (i === null || !gap) return;
    this.revealed.update((s) => new Set(s).add(i)); // [Fix 2026-11-29]: el verso queda «hecho» → no se vuelve a pausar
    this.typed.set(gap.answer);
    this.blocked.set(null);
    this.fillMsg.set(null);
    this.player.resume();
  }

  // [repeatGap · 2026-11-27]: Aula (el avatar) repite el verso en pausa con su voz; la canción sigue en pausa hasta que el alumno responda
  //   antes se saltaba atrás en la pista/vídeo y a veces sonaba otro verso o se quitaba la pausa | [Principio]: SRP (la voz la pone la fachada)
  protected repeatGap(): void {
    const i = this.blocked();
    if (i !== null) this.player.sayLine(i);
  }

  constructor() {
    // [Completa la letra]: al PASAR de un verso con hueco sin resolver al siguiente → pausa y se pide la palabra | `untracked`: solo reacciona al verso actual
    let prev = -1;
    effect(() => {
      const i = this.player.current();
      untracked(() => {
        const was = prev;
        prev = i;
        // [Fix 2026-11-25 · «el vídeo no se pausa»]: ya no se exige state === 'singing' (YouTube a veces no avisa el playerState) → basta con que el verso AVANCE
        //   y se busca el primer hueco sin resolver entre el verso anterior y el actual (un salto de tiempo podía saltarse el hueco) | [Paradigma]: Funcional (findIndex)
        // [Reinicio · 2026-11-29 · «al repetir la actividad la letra sale ya completa»]: la canción vuelve al principio (fin → 1.er verso)
        //   → huecos otra vez vacíos para practicar de nuevo
        if (i >= 0 && i < was && i <= 0 && this.mode() === 'fill') return this.resetFill();
        if (this.mode() !== 'fill' || this.blocked() !== null || was < 0 || i <= was) return;
        const k = this.gaps().findIndex((g, j) => j >= was && j < i && !!g && !this.done(j));
        if (k >= 0) this.block(k);
      });
    });
    // [Pausa EN el hueco · 2026-11-25 · pedido del usuario «el video se debe pausar automáticamente cuando se tiene que completar el texto»]:
    //   en cuanto el marcador llega a la palabra que falta (sungWords > gap.at) se pausa el audio/vídeo y se pide la palabra; antes solo al terminar el verso
    //   `effect` (Angular signals): reacciona al progreso del verso | `untracked`: bloquear no re-dispara el efecto | [Patrón]: Observer + State Machine (sonando → en pausa → sonando)
    effect(() => {
      if (this.mode() !== 'fill' || this.blocked() !== null) return;
      const i = this.player.current();
      const gap = this.gaps()[i];
      const line = this.player.lines()[i];
      if (!gap || !line || this.done(i)) return;
      if (sungWords(gap.words, this.player.progress() ?? 0, line.wordTiming) > gap.at) untracked(() => this.block(i));
    });
    // [2026-11-25]: otro verso con hueco → campo, intentos y mensaje limpios (sin arrastrar el «Correcto» del anterior)
    effect(() => {
      this.answerAt();
      untracked(() => {
        this.typed.set('');
        this.tries.set(0);
      });
    });
    // Canción nueva → marcador de huecos a cero
    effect(() => {
      this.music.song.data();
      untracked(() => this.resetFill());
    });
    // [2026-11-29]: la canción terminó → al volver a pulsar reproducir empieza con los huecos vacíos | `state` de la fachada ('stopped' al acabar)
    let wasPlaying = false;
    effect(() => {
      const st = this.player.state();
      untracked(() => {
        const last = this.player.lines().length - 1;
        if (wasPlaying && st === 'stopped' && this.player.current() >= last - 1 && this.mode() === 'fill') this.resetFill();
        wasPlaying = st === 'singing';
      });
    });
    effect(() => {
      const id = this.id();
      if (id) void this.music.loadSong(id);
    });
    effect(() => this.player.song.set(this.music.song.data()));
    afterNextRender(() => this.player.bind(this.audio().nativeElement));
    // [2026-11-05]: iframe de YouTube en pantalla → la fachada escucha su tiempo
    effect(() => {
      const f = this.embedFrame()?.nativeElement;
      if (f && /youtube/.test(this.music.song.data()?.embedUrl ?? '')) this.player.bindYouTube(f);
    }); // `afterNextRender`: el <audio> ya existe en el DOM
    inject(DestroyRef).onDestroy(() => this.player.stop()); // Salir de la página detiene la canción y el análisis
  }

  // [compact]: Spotify y SoundCloud son barras de audio (sin vídeo) → alto fijo
  protected compact(url: string | null): boolean {
    return !!url && /spotify|soundcloud|deezer|apple/.test(url);
  }

  protected license(): string {
    const s = this.music.song.data();
    const lic = this.i18n.t().media.license;
    return s
      ? this.i18n.fmt(lic.shown, { type: lic.types[s.license.type], holder: s.license.holder })
      : '';
  }
}
