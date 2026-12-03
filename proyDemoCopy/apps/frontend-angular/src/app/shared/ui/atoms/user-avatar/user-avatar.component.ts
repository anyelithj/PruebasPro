import { ChangeDetectionStrategy, Component, computed, inject, Injectable, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/http/api-url.token';
import { SessionService } from '@core/auth/session.service';
// [UserAvatar · Átomo + servicio · 2026-11-25 · pedido del usuario «terminar el avatar»]: el MISMO avatar humanoide de «Mi perfil» (Next.js AvatarCard → HumanoidAvatar)
//   dibujado en Angular con la configuración guardada en la BD → representa al ALUMNO en el Tutor, Diálogos y la credencial pública
// [Patrón]: Presentational Component (SVG con inputs) + Singleton Service (una sola lectura de GET /profile/me por sesión) | [Principio]: DRY + SRP
// [A11y]: decorativo (`aria-hidden`) — el nombre «Tú» o el del titular ya va en texto al lado | sin colores de tema: son los que eligió el usuario

export interface UserAvatarConfig {
  skinColor: string;
  eyeColor: string;
  hairColor: string;
  clothesColor: string;
  accessory: string;
  showOnCredential?: boolean;
}

// [UserAvatarService]: avatar del usuario con sesión | `providedIn: 'root'` (Angular): singleton | fail-soft: sin perfil → null (no se dibuja)
@Injectable({ providedIn: 'root' })
export class UserAvatarService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);
  private readonly session = inject(SessionService);
  readonly config = signal<UserAvatarConfig | null>(null);
  private loaded = false;

  // [load]: GET /api/profile/me (BFF) una sola vez → `avatarConfig` | `firstValueFrom` (RxJS)
  load(): void {
    if (this.loaded || !this.session.isAuthenticated?.()) return; // `?.()`: dobles de prueba de SessionService sin la señal
    this.loaded = true;
    void firstValueFrom(this.http.get<{ avatarConfig?: UserAvatarConfig | null }>(`${this.api}/profile/me`))
      .then((p) => this.config.set(p.avatarConfig ?? null))
      .catch(() => (this.loaded = false)); // Reintenta en la próxima pantalla
  }
}

// [DEFAULT_AVATAR · 2026-11-26]: mismo avatar por defecto que Next.js (AvatarCard) → si el alumno aún no guardó el suyo, los diálogos igual lo muestran
export const DEFAULT_USER_AVATAR: UserAvatarConfig = Object.freeze({ skinColor: '#D4956A', eyeColor: '#6366F1', hairColor: '#4A2010', clothesColor: '#8B5CF6', accessory: 'none' });

const PRIMARY = '#6366F1'; // Mismo índigo de la gorra / visor VR que el avatar de Next.js
const PRIMARY_DARK = '#4F46E5';

@Component({
  selector: 'aula-user-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-grid shrink-0 place-items-center' },
  template: `
    @if (cfg(); as c) {
      <svg viewBox="0 0 100 165" [attr.class]="size()" aria-hidden="true">
        <circle cx="50" cy="38" r="22" [attr.fill]="c.skinColor" />
        <path d="M28 34 Q30 14 50 12 Q70 14 72 34 Q70 20 50 18 Q30 20 28 34 Z" [attr.fill]="c.hairColor" />
        @if (c.accessory === 'cap') {
          <ellipse cx="50" cy="22" rx="24" ry="8" [attr.fill]="primary" />
          <path d="M26 22 Q26 10 50 8 Q74 10 74 22" [attr.fill]="primary" />
          <rect x="26" y="20" width="48" height="6" rx="2" [attr.fill]="primaryDark" />
        }
        @if (c.accessory === 'vr') {
          <rect x="30" y="26" width="40" height="20" rx="5" fill="#1A1A2E" stroke="#333" stroke-width="1" />
          <circle cx="42" cy="36" r="5" [attr.fill]="primary" opacity="0.6" />
          <circle cx="58" cy="36" r="5" [attr.fill]="primary" opacity="0.6" />
        } @else {
          <!-- [2026-11-26]: ojos que parpadean como la cara de «Aula» (escala vertical) · \`motion-safe:\` (Tailwind) → quietos con prefers-reduced-motion -->
          <g class="origin-center motion-safe:animate-[aula-blink_4.5s_ease-in-out_infinite]" style="transform-box: fill-box">
            <circle cx="43" cy="36" r="3.5" [attr.fill]="c.eyeColor" />
            <circle cx="57" cy="36" r="3.5" [attr.fill]="c.eyeColor" />
          </g>
        }
        <!-- [2026-11-26 · diálogos]: boca que se abre con el volumen de la voz (\`mouth\` 0..1, LipSyncService) · cerrada = sonrisa -->
        @if (mouthOpen() > 0.08) {
          <ellipse cx="50" cy="50" rx="5" [attr.ry]="1 + mouthOpen() * 4" fill="#3b0d0d" />
          <ellipse cx="50" [attr.cy]="51 + mouthOpen() * 2" rx="3" [attr.ry]="0.5 + mouthOpen() * 1.5" fill="#fb7185" />
        } @else {
          <path d="M44 48 Q50 53 56 48" fill="none" stroke="#7C3F1E" stroke-width="1.5" stroke-linecap="round" />
        }
        <rect x="46" y="58" width="8" height="10" rx="3" [attr.fill]="c.skinColor" />
        <path d="M30 76 Q28 98 29 112 L44 112 L45 90 L50 96 L55 90 L56 112 L71 112 Q72 98 70 76 Q61 68 50 67 Q39 68 30 76 Z" [attr.fill]="c.clothesColor" />
        <path d="M30 78 Q20 88 21 100 L27 99 Q27 88 35 80 Z" [attr.fill]="c.clothesColor" />
        <path d="M70 78 Q80 88 79 100 L73 99 Q73 88 65 80 Z" [attr.fill]="c.clothesColor" />
        <path d="M44 112 L42 148 L48 148 L50 128 L52 148 L58 148 L56 112 Z" fill="#1A1A2E" />
        @if (c.accessory === 'glasses') {
          <circle cx="43" cy="35" r="5" fill="none" stroke="#aaa" stroke-width="1.5" />
          <circle cx="57" cy="35" r="5" fill="none" stroke="#aaa" stroke-width="1.5" />
          <line x1="48" y1="35" x2="52" y2="35" stroke="#aaa" stroke-width="1" />
        }
        @if (c.accessory === 'headphones') {
          <ellipse cx="24" cy="38" rx="4" ry="6" fill="#444" />
          <ellipse cx="76" cy="38" rx="4" ry="6" fill="#444" />
          <path d="M24 32 Q24 18 50 16 Q76 18 76 32" fill="none" stroke="#333" stroke-width="3" />
        }
      </svg>
    }
  `,
  styles: `
    @keyframes aula-blink {
      0%,
      92%,
      100% {
        transform: scaleY(1);
      }
      95% {
        transform: scaleY(0.1);
      }
    }
  `,
})
export class UserAvatarComponent {
  private readonly service = inject(UserAvatarService);
  // `input()` (Angular 17+): configuración explícita (credencial pública) o, si falta, la del usuario con sesión
  readonly config = input<UserAvatarConfig | null | undefined>(undefined);
  readonly size = input('h-10 w-6'); // Clases de tamaño del SVG (alto · ancho, proporción 100×165)
  readonly mouth = input(0); // [2026-11-26]: apertura de la boca 0..1 (diálogos: habla con la voz del turno)
  readonly orDefault = input(false); // [2026-11-26]: sin avatar guardado → avatar por defecto (en vez de no dibujar nada)
  protected readonly primary = PRIMARY;
  protected readonly primaryDark = PRIMARY_DARK;
  protected readonly mouthOpen = computed(() => Math.max(0, Math.min(1, this.mouth()))); // `Math.min/max` (JS): recorta a 0..1
  protected readonly cfg = computed(() => (this.config() === undefined ? this.service.config() : this.config()) ?? (this.orDefault() ? DEFAULT_USER_AVATAR : null));

  constructor() {
    this.service.load(); // Solo lee el perfil si hace falta (singleton, una vez)
  }
}
