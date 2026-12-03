import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Cache } from 'cache-manager';
import {
  ArrayContains,
  ILike,
  type FindOptionsWhere,
  type Repository,
} from 'typeorm';
import {
  GUTENBERG_ATTRIBUTION,
  visibleBooks,
  type CatalogBook,
} from '../domain/book';
import {
  BOOK_CATALOG,
  type BookCatalogPort,
  type BookSearch,
} from '../domain/book-catalog.port';
import { Book } from '../domain/entities/book.entity';
import { WIKISOURCE_ATTRIBUTION } from '../domain/wikisource';
// [UseCases SearchBooks / GetBook · Libros · RF-145 · 2026-11-14]: búsqueda por título o autor con filtro de idioma y de dominio público (Colombia)
// [Caché]: Redis (página de resultados, 24 h) + PostgreSQL (ficha de cada libro visto → abrirlo no vuelve a pedir el catálogo)
// [Patrón]: Cache-aside + Ports & Adapters | [Principio]: DIP (BookCatalogPort) + SRP | [Atribución]: cada libro la lleva

export const SEARCH_TTL_MS = 24 * 60 * 60 * 1000;

export interface BookView extends CatalogBook {
  attribution: string;
  sourceUrl: string; // Ficha del libro en gutenberg.org o la página de Wikisource
}
export interface BookSearchResult {
  books: BookView[];
  page: number;
  hasNext: boolean;
}

// [2026-11-17]: atribución y enlace según el origen (Gutenberg o Wikisource)
const toView = (b: CatalogBook): BookView => ({
  ...b,
  source: b.source ?? 'gutenberg',
  imageUrl: b.imageUrl ?? null,
  ...(b.source === 'wikisource'
    ? { attribution: WIKISOURCE_ATTRIBUTION, sourceUrl: b.textUrl ?? '' }
    : {
        attribution: GUTENBERG_ATTRIBUTION,
        sourceUrl: `https://www.gutenberg.org/ebooks/${b.id}`,
      }),
});
const fromEntity = (e: Book): CatalogBook => ({
  id: e.id,
  title: e.title,
  authors: e.authors,
  languages: e.languages,
  textUrl: e.textUrl,
  downloadCount: e.downloadCount,
  source: e.source,
  imageUrl: e.imageUrl,
  genre: e.genre,
});
export const OFFLINE_PAGE_SIZE = 32; // Tamaño de página del respaldo local (≈ el de Gutendex)
export const CATALOG_BUDGET_MS = 20_000; // Plazo del catálogo externo antes de usar la BD (< 30 s del TimeoutInterceptor)

@Injectable()
export class SearchBooksUseCase {
  constructor(
    @Inject(BOOK_CATALOG) private readonly catalog: BookCatalogPort,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
    @InjectRepository(Book) private readonly books: Repository<Book>,
  ) {}

  private readonly log = new Logger(SearchBooksUseCase.name);

  async search(q: BookSearch, now = new Date()): Promise<BookSearchResult> {
    const key = `books:search:${q.language ?? '*'}:${q.genre ?? '*'}:${(q.search ?? '').trim().toLowerCase()}:${q.page}`;
    const hit = await this.cache.get<BookSearchResult>(key);
    if (hit) return hit;
    // [Fix 2026-11-23 · «El catálogo de libros no responde (timeout)»]: Gutendex caído/lento → se responde con los libros ya guardados en PostgreSQL
    // (sin guardar en Redis: al volver la red, la siguiente búsqueda trae el catálogo completo) | [Patrón]: Fallback + Cache-aside | [Principio]: Fail Soft
    let page: Awaited<ReturnType<BookCatalogPort['search']>>;
    try {
      // `Promise.race` (ES2015): el catálogo tiene CATALOG_BUDGET_MS; Wikisource + 3 intentos a Gutendex podían pasar los 30 s del TimeoutInterceptor (408)
      page = await Promise.race([
        this.catalog.search(q),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error('timeout')),
            CATALOG_BUDGET_MS,
          ).unref(),
        ),
      ]);
    } catch (err) {
      this.log.warn(
        `Catálogo externo sin respuesta, se usa la BD: ${err instanceof Error ? err.message : String(err)}`,
      );
      return this.searchStored(q, now);
    }
    const visible = visibleBooks(page.books, now.getFullYear(), q.language);
    // Upsert por id (PK) · `genre` solo si vino en la búsqueda (propiedad `undefined` = TypeORM no toca la columna → no se borra el género guardado)
    if (visible.length)
      await this.books.save(
        visible.map((b) =>
          this.books.create({ ...b, genre: b.genre ?? undefined }),
        ),
      );
    const result = {
      books: visible.map(toView),
      page: q.page,
      hasNext: page.hasNext,
    };
    await this.cache.set(key, result, SEARCH_TTL_MS);
    return result;
  }

  // [searchStored]: respaldo local — idioma (`ArrayContains` → `@>` de PostgreSQL), género y título/autor (`ILike`), más descargados primero
  private async searchStored(
    q: BookSearch,
    now: Date,
  ): Promise<BookSearchResult> {
    const base: FindOptionsWhere<Book> = {
      ...(q.language ? { languages: ArrayContains([q.language]) } : {}),
      ...(q.genre ? { genre: q.genre } : {}),
    };
    const term = q.search?.trim();
    // ponytail: el autor se busca solo por título (authors es jsonb) · añadir búsqueda en jsonb si se echa en falta
    const where = term
      ? { ...base, title: ILike(`%${term.replace(/[%_\\]/g, '\\$&')}%`) }
      : base;
    const rows = await this.books.find({
      where,
      order: { downloadCount: 'DESC', id: 'ASC' },
      skip: (q.page - 1) * OFFLINE_PAGE_SIZE,
      take: OFFLINE_PAGE_SIZE + 1, // +1 → sabe si hay página siguiente sin COUNT
    });
    const visible = visibleBooks(
      rows.slice(0, OFFLINE_PAGE_SIZE).map(fromEntity),
      now.getFullYear(),
      q.language,
    );
    return {
      books: visible.map(toView),
      page: q.page,
      hasNext: rows.length > OFFLINE_PAGE_SIZE,
    };
  }

  // [get]: ficha de un libro (BD primero; si no, el catálogo) · un libro que no pase el filtro de dominio público no existe para la plataforma
  async get(id: number, now = new Date()): Promise<BookView> {
    const stored = await this.books.findOne({ where: { id } });
    const book = stored ? fromEntity(stored) : await this.catalog.getById(id);
    if (!book || !visibleBooks([book], now.getFullYear()).length)
      throw new NotFoundException('Libro no disponible');
    if (!stored) await this.books.save(this.books.create(book));
    return toView(book);
  }
}
