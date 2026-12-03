import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Faq } from '../../../domain/entities/faq.entity';
import type { FaqIndexSync } from '../create-faq.use-case';
import { DeleteFaqUseCase } from '../update-faq.use-case';
// [DeleteFaqUseCase · 2026-11-22]: borra la FAQ y reconstruye el índice del Agente Guía; id inexistente → 404

describe('DeleteFaqUseCase', () => {
  const sync = { execute: jest.fn().mockResolvedValue(undefined) } as unknown as FaqIndexSync;
  const repo = (affected: number) => ({ delete: jest.fn().mockResolvedValue({ affected }) }) as unknown as Repository<Faq>;

  it('elimina y sincroniza el índice', async () => {
    await expect(new DeleteFaqUseCase(repo(1), sync).execute('id', 'tok')).resolves.toEqual({ deleted: true });
    expect(sync.execute).toHaveBeenCalledWith('tok');
  });
  it('lanza 404 si no existe', async () => {
    await expect(new DeleteFaqUseCase(repo(0), sync).execute('id', 'tok')).rejects.toBeInstanceOf(NotFoundException);
  });
});
