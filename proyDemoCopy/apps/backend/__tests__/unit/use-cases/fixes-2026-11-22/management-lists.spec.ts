import { ListActivitiesUseCase } from '../../../../src/modules/practice/application/use-cases/list-activities.use-case';
import { ListDialoguesUseCase } from '../../../../src/modules/dialogues/application/use-cases/list-dialogues.use-case';
// [Fix 2026-11-22 · «Gestión no muestra lo mismo que las tarjetas»]: con `mine` el ADMIN gestiona TODO (cualquier autor y estado) y el docente solo lo suyo
// [Patrón]: Test Double (repositorio que captura el `where`) | Jest

// [captureRepo]: repositorio falso que guarda el filtro recibido | `find` devuelve [] (solo importa el `where`)
const captureRepo = () => {
  const calls: Array<{ where: Record<string, unknown> }> = [];
  return { calls, find: (opts: { where: Record<string, unknown> }) => (calls.push(opts), Promise.resolve([])) };
};

describe('Listas de Gestión (mine)', () => {
  it('Práctica: ADMIN sin filtro de autor ni de estado; docente con su createdBy', async () => {
    const repo = captureRepo();
    const uc = new ListActivitiesUseCase(repo as never);
    await uc.execute({ id: 'a1', role: 'ADMIN' }, { mine: true });
    await uc.execute({ id: 't1', role: 'TEACHER' }, { mine: true });
    expect(repo.calls[0].where).not.toHaveProperty('createdBy');
    expect(repo.calls[0].where).not.toHaveProperty('status');
    expect(repo.calls[1].where).toMatchObject({ createdBy: 't1' });
  });

  it('Diálogos: ADMIN ve todos (también sin confirmar); docente solo los suyos', async () => {
    const repo = captureRepo();
    const uc = new ListDialoguesUseCase(repo as never);
    await uc.execute({ id: 'a1', role: 'ADMIN' } as never, { mine: true });
    await uc.execute({ id: 't1', role: 'TEACHER' } as never, { mine: true });
    expect(repo.calls[0].where).not.toHaveProperty('createdBy');
    expect(repo.calls[0].where).not.toHaveProperty('levelStatus');
    expect(repo.calls[1].where).toMatchObject({ createdBy: 't1' });
  });
});
