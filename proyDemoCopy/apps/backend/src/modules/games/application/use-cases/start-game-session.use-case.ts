import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { VocabularyEntry } from '../../../vocabulary/domain/entities/vocabulary-entry.entity';
import { bankFor, pick } from '../../domain/game-content';
import { GAME_META, type GameType } from '../../domain/game-type';
import {
  GameSession,
  type GameSessionContent,
} from '../../domain/entities/game-session.entity';
import { RolePlayScenario } from '../../domain/entities/roleplay-scenario.entity';
import { GameDeck } from '../../domain/entities/game-deck.entity';
// [UseCase StartGameSession · Sprint 8.5 · RF-98/RF-100/RF-101]: crea la partida con su contenido — vocabulario del banco del usuario (o tarjetas propias si aún no tiene), tarjeta de tabú, tema, escenario o frases de comprensión | [Patrón]: Use Case (Command) + Factory (contenido según la familia del juego) | [Principio]: SRP + DRY (banco de Vocabulary, contenido de game-content) | [Paradigma]: POO + async/await

export interface StartGameInput {
  gameType: GameType;
  language: string;
  level?: string | null;
  difficulty?: number;
  scenarioId?: string;
  deckId?: string; // [2026-10-25]: juego con material propio (Gestión → Actividades → Juegos) → sus palabras en vez del banco
  theme?: string; // [2026-11-11]: tema elegido del banco (categoría de tarjetas o tema de conversación) · vacío = al azar
}

const SIZE_BY_DIFFICULTY = [6, 8, 12]; // Palabras por partida según dificultad
// [2026-11-27 · tableros cuadrados]: bingo n×n casillas · parejas 2·p = n×n cartas (8 → 4×4, 18 → 6×6) | [Patrón]: Lookup Table | [Principio]: OCP
const SQUARE_SIZES: Readonly<Partial<Record<GameType, readonly number[]>>> = { bingo: [9, 16, 16], memory: [8, 8, 18] };
export const sizeFor = (gameType: GameType, difficulty: number): number =>
  (SQUARE_SIZES[gameType] ?? SIZE_BY_DIFFICULTY)[difficulty - 1];

// [gapOf · 2026-11-11]: palabra que se oculta en el dictado de una frase del docente → la más larga (más informativa) | Función pura
export const gapOf = (text: string): string =>
  text.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, '')).reduce((a, b) => (b.length > a.length ? b : a), '');

// [shuffle]: Fisher-Yates sobre una copia (no muta la entrada) | [Paradigma]: Funcional
const shuffle = <T>(items: T[]): T[] => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

@Injectable()
export class StartGameSessionUseCase {
  constructor(
    @InjectRepository(GameSession)
    private readonly sessions: Repository<GameSession>,
    @InjectRepository(VocabularyEntry)
    private readonly entries: Repository<VocabularyEntry>,
    @InjectRepository(RolePlayScenario)
    private readonly scenarios: Repository<RolePlayScenario>,
    @InjectRepository(GameDeck)
    private readonly decks?: Repository<GameDeck>, // `?`: las pruebas antiguas construyen el caso de uso sin mazos
  ) {}

  async execute(userId: string, input: StartGameInput): Promise<GameSession> {
    const difficulty = Math.min(Math.max(input.difficulty ?? 1, 1), 3);
    const bank = bankFor(input.language);
    // [2026-11-11 · Elegir tema]: categoría de tarjetas o tema concreto del banco; desconocido o vacío → al azar
    const themed = bank.taboo.filter((c) => c.category === input.theme);
    const cards = themed.length ? themed : bank.taboo;
    const card = pick(cards);
    const family = GAME_META[input.gameType].family;

    // [Vocabulario]: banco propio del usuario; si tiene menos de 4 palabras, tarjetas propias del proyecto (palabra + emoji)
    const mine = await this.entries.find({
      where: { userId, language: input.language },
      take: 200,
    });
    const vocabulary =
      mine.length >= 4 && input.gameType !== 'quick_sort' && !themed.length // [quick_sort]: necesita categorías → siempre el banco propio (CC BY) · con tema elegido → tarjetas del tema
        ? shuffle(mine)
            .slice(0, sizeFor(input.gameType, difficulty))
            .map((e) => ({
              entryId: e.id,
              // [2026-11-03 · Regla obligatoria]: el juego evalúa el sustantivo CON su artículo/clasificador (singular: «der Tisch»)
              term: e.grammar?.headword.split(' – ')[0] || e.term,
              translation: e.translation,
            }))
        : shuffle(themed.length >= 2 || input.gameType !== 'quick_sort' ? cards : bank.taboo)
            .slice(0, sizeFor(input.gameType, difficulty))
            .map((c) => ({
              term: c.target,
              emoji: c.emoji,
              category: c.category,
            }));

    // [Mazo propio · 2026-10-25]: el docente creó el juego con sus palabras → se barajan TODAS (el tamaño lo decidió él)
    const deck = input.deckId
      ? await this.decks?.findOneBy({ id: input.deckId, archivedAt: IsNull() })
      : null;
    if (input.deckId && !deck)
      throw new NotFoundException('Juego no encontrado');
    const items = deck ? shuffle(deck.items) : [];
    const content: GameSessionContent = {
      vocabulary: deck && family === 'vocab'
        ? items.map((i) => ({
            term: i.term,
            translation: i.translation,
            emoji: i.emoji,
            image: i.image,
            category: i.category,
          }))
        : deck
          ? []
          : vocabulary,
      fallback: deck ? false : bank.fallback,
    };
    const one = items[0]; // [2026-11-11]: juegos que no son de vocabulario → tarjeta, tema o frases del mazo del docente
    const csv = (s?: string) => (s ?? '').split(',').map((w) => w.trim()).filter(Boolean);
    let scenarioId: string | null = null;
    switch (input.gameType) {
      case 'taboo':
      case 'forbidden_word':
        Object.assign(content, {
          target: one ? one.term : card.target,
          forbidden: one ? csv(one.words) : card.forbidden,
        });
        break;
      case 'twenty_questions':
      case 'describe_guess':
        content.target = one ? one.term : card.target; // Secreto: no se envía al cliente (ver toView)
        break;
      case 'chained_story':
        // [Fix 2026-11-27 · «Social media does more good than harm» en la historia]: el banco solo tiene temas de debate → sin mazo, la historia se guía por la palabra de cada turno (sin tema)
        content.topic = one ? one.term : null;
        break;
      case 'debate':
      case 'random_topic':
      case 'speed_speaking':
        content.topic = one ? one.term : bank.topics.includes(input.theme ?? '') ? input.theme! : pick(bank.topics);
        break;
      case 'role_play': {
        if (deck) {
          // [2026-11-11]: role-play del docente → cada ítem es un objetivo (texto) con sus palabras clave; el rol es el título del juego
          Object.assign(content, {
            role: deck.title,
            objectives: deck.items.map((i, k) => ({ id: `g${k + 1}`, text: i.term, keywords: csv(i.words).map((w) => w.toLowerCase()) })),
            met: [],
            topic: deck.title,
          });
          content.vocabulary = [...new Set(deck.items.flatMap((i) => csv(i.words)))].map((term) => ({ term }));
          break;
        }
        const scenario = input.scenarioId
          ? await this.scenarios.findOneBy({
              id: input.scenarioId,
              archivedAt: IsNull(),
            })
          : null;
        if (!scenario)
          throw new NotFoundException('Elige un escenario de role-play');
        scenarioId = scenario.id;
        Object.assign(content, {
          role: scenario.role,
          objectives: scenario.objectives,
          met: [],
          topic: scenario.title,
        });
        content.vocabulary = scenario.vocabulary.map((term) => ({ term }));
        break;
      }
      default:
        if (family === 'listening')
          content.lines = deck
            ? items.slice(0, 5).map((i) => ({ text: i.term, ...(i.answer ? { answer: i.answer } : {}), ...(i.question ? { question: i.question } : {}), gap: gapOf(i.term) }))
            : shuffle(bank.listening).slice(0, 5);
    }
    if (family === 'vocab' && content.vocabulary.length < 2)
      throw new BadRequestException(
        'No hay suficientes palabras para este juego',
      );

    return this.sessions.save(
      this.sessions.create({
        userId,
        gameType: input.gameType,
        language: deck?.language ?? input.language,
        level: deck?.level ?? input.level ?? null,
        difficulty,
        scenarioId,
        content,
        status: 'active',
      }),
    );
  }
}

// [toView]: oculta el secreto de 20 preguntas y de describe y adivina (los adivina el usuario) | [Principio]: mínimo privilegio
export function toView(session: GameSession): GameSession {
  if (
    session.status === 'active' &&
    (session.gameType === 'twenty_questions' ||
      session.gameType === 'describe_guess')
  )
    return { ...session, content: { ...session.content, target: null } };
  return session;
}
