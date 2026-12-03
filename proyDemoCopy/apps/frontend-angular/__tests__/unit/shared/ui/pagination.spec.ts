import { pageSlice, pageWindow } from '@shared/ui/molecules/pagination/pagination.component';
// [aula-pagination · 2026-11-22]: reglas puras del paginador (0 = elipsis)
describe('pageWindow / pageSlice', () => {
  it('todas las páginas si son pocas', () => expect(pageWindow(1, 3)).toEqual([1, 2, 3]));
  it('elipsis a ambos lados', () => expect(pageWindow(6, 12)).toEqual([1, 0, 5, 6, 7, 0, 12]));
  it('recorta la página pedida', () => expect(pageSlice([1, 2, 3, 4, 5], 2, 2)).toEqual([3, 4]));
});
