import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, from } from 'rxjs';
import { AsyncState } from '@shared/utils/async-state';
import { OwnLlmRepository } from '../domain/own-llm.repository.port';
import {
  chunkText,
  mergeCorrections,
  segmentText,
  startReview,
  type Review,
  type WritingCorrection,
  type WritingInput,
  type WritingScope,
} from '../domain/models/own-llm';
// [OwnLlmFacade · Aplicación]: casos de uso «cargar alcance» y «corregir redacción» + estado con signals | [Patrón]: Facade + State Machine (AsyncState) | [Principio]: SRP (la página no sabe de HTTP) + DIP (depende del puerto) | [Paradigma]: Reactivo
// `@Injectable()` sin providedIn: se provee en own-llm.routes.ts → una instancia por visita a la ruta (estado limpio)

@Injectable()
export class OwnLlmFacade {
  private readonly repo = inject(OwnLlmRepository);

  readonly scope = new AsyncState<WritingScope>();
  readonly correction = new AsyncState<WritingCorrection>();
  // [Revisión · 2026-10-27 → 2026-10-28]: FOTO del texto enviado + sus errores (para resaltarlos); el editor sigue libre aparte · null = sin corrección
  readonly review = signal<Review | null>(null);

  // `computed`: tramos del texto con los errores marcados (se recalcula con cada corrección)
  readonly segments = computed(() => {
    const r = this.review();
    return r ? segmentText(r.text, r.findings) : [];
  });

  detect(text: string): Promise<string | null> {
    return firstValueFrom(this.repo.detect(text)).catch(() => null); // Fail Soft: sin detección se sigue pudiendo corregir con «auto»
  }

  // [estimateLevel · 2026-11-25 · pedido del usuario]: el selector «Nivel MCER» se ajusta solo al texto | Fail Soft: null → se conserva el nivel elegido
  estimateLevel(text: string, language: string): Promise<string | null> {
    return firstValueFrom(this.repo.estimateLevel(text, language)).catch(() => null);
  }

  loadScope(): Promise<WritingScope | null> {
    return this.scope.run(this.repo.scope());
  }

  // [progress · 2026-11-24]: trozo que se está corrigiendo (textos largos) → «Corrigiendo parte 2 de 4» | null = una sola petición
  readonly progress = signal<{ done: number; total: number } | null>(null);

  // [correct · 2026-11-24 · textos largos]: el texto se reparte en trozos de frases (`chunkText`) y se corrigen UNO TRAS OTRO (en CPU el modelo atiende de uno en uno);
  // un trozo que falla queda sin corregir y el resto sí (antes un texto de ~1000 caracteres o un archivo → 503 y nada corregido)
  // [Patrón]: Scatter-Gather secuencial + Fail Soft | `from` (RxJS): Promise → Observable para el mismo ciclo de AsyncState
  async correct(input: WritingInput): Promise<WritingCorrection | null> {
    this.review.set(null);
    const res = await this.correction.run(from(this.correctInChunks(input)));
    this.progress.set(null);
    if (res) this.review.set(startReview(input.text, res.findings)); // Las posiciones ya están sobre el texto completo enviado
    return res;
  }

  private async correctInChunks(input: WritingInput): Promise<WritingCorrection> {
    const chunks = chunkText(input.text);
    if (chunks.length <= 1) return firstValueFrom(this.repo.correct(input)); // Texto corto: una petición, como siempre (el error llega tal cual)
    const results: (WritingCorrection | null)[] = [];
    let language = input.language; // «auto» se resuelve con el primer trozo → los demás usan ese idioma (coherencia)
    let lastError: unknown = null;
    for (const [i, c] of chunks.entries()) {
      this.progress.set({ done: i + 1, total: chunks.length });
      try {
        const r = await firstValueFrom(this.repo.correct({ ...input, text: c.text, language }));
        if (language === 'auto' && r.language) language = r.language as WritingInput['language'];
        results.push(r);
      } catch (err) {
        lastError = err;
        results.push(null);
      }
    }
    const merged = mergeCorrections(input.text, chunks, results);
    if (!merged) throw lastError instanceof Error ? lastError : new Error(String(lastError)); // Ningún trozo → error (AsyncState lo muestra)
    return merged;
  }

  // [reset · 2026-10-28]: «Borrar texto» vacía también el resultado (vuelve al estado inicial) | `set` (signals) sobre el AsyncState
  reset(): void {
    this.review.set(null);
    this.correction.data.set(null);
    this.correction.error.set(null);
    this.correction.status.set('idle');
  }
}
