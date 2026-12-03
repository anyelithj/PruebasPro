import type { Repository } from 'typeorm';
import type { AssistantClientService } from '../../../../ai/assistant-client.service';
import type { Faq } from '../../../domain/entities/faq.entity';
import type { ManualArticle } from '../../../domain/entities/manual-article.entity';
import type { FaqIndexSync } from '../create-faq.use-case';
import { ReindexManualUseCase } from '../reindex-manual.use-case';
// [ReindexManualUseCase · 2026-11-22]: carpeta del manual ausente → no lanza 503, conserva los artículos publicados y aun así reindexa la FAQ

describe('ReindexManualUseCase (carpeta ausente)', () => {
  it('omite el idioma, no borra sus artículos y sincroniza la FAQ', async () => {
    process.env.HELP_MANUAL_DIR = '/no/existe/manual'; // `process.env` (Node.js): fuerza una carpeta inexistente
    const articles = {
      find: jest.fn().mockResolvedValue([{ slug: 'inicio', locale: 'es', sha256: 'x' }]),
      save: jest.fn().mockResolvedValue([]),
      create: jest.fn((x: unknown) => x),
      remove: jest.fn(),
    } as unknown as Repository<ManualArticle>;
    const faqs = {} as Repository<Faq>;
    const assistant = { reindexManual: jest.fn().mockResolvedValue({ sections: 0 }) } as unknown as AssistantClientService;
    const sync = { execute: jest.fn().mockResolvedValue(3) } as unknown as FaqIndexSync;

    const r = await new ReindexManualUseCase(articles, faqs, assistant, sync).execute('tok');

    expect(r.missingLocales).toEqual(['es', 'en']);
    expect(articles.remove).not.toHaveBeenCalled();
    expect(sync.execute).toHaveBeenCalledWith('tok');
    delete process.env.HELP_MANUAL_DIR;
  });
});
