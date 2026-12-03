import { play, startFails } from '@testing/games';
import ChainedStoryPage from '@features/games/presentation/pages/chained-story.page';
// [Spec ChainedStoryPage · Fase 8]: preparar → Empezar → contenido del juego; y error del backend visible al empezar | [Herramienta]: render() + msw (utilidad común @testing/games)

describe('ChainedStoryPage', () => {
  it('al empezar muestra el juego «Historia encadenada»', async () => {
    const r = await play(ChainedStoryPage, 'chained_story', 'Historia encadenada', { target: null, forbidden: [] });
    // [2026-11-27]: la historia muestra desde el inicio la palabra que debe usar la frase (no el tema de debate)
    expect(r.el.textContent).toContain('Usa esta palabra en tu frase');
    expect(r.el.textContent).toContain('Usa la palabra: apple');
    expect(r.el.querySelector('[role="timer"]')).not.toBeNull(); // Cuenta regresiva por turno
  });

  it('si el backend rechaza la partida, se ve la alerta y se puede reintentar', async () => {
    await startFails(ChainedStoryPage);
  });
});
