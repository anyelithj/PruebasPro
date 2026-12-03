import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationPreference } from '../../domain/entities/notification-preference.entity';
import {
  ALWAYS_ON,
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from '../../domain/notification-category';
// [UseCase NotificationPreferences · 2026-11-22 · diseño 58.2]: leer y guardar las preferencias del usuario + decidir si un aviso se entrega (`allows`)
// [Patrón]: Use Case (Query + Command) + Policy (allows) | [Principio]: SRP + mínimo privilegio (todo por el userId del JWT) | [Paradigma]: POO + async/await

// [PreferencesView]: lo que ve la UI → TODAS las categorías con su estado (true = activa) y cuáles no se pueden apagar
export interface PreferencesView {
  inApp: boolean;
  email: boolean;
  categories: Record<NotificationCategory, boolean>;
  locked: NotificationCategory[];
}

export interface PreferencesInput {
  inApp?: boolean;
  email?: boolean;
  categories?: Partial<Record<NotificationCategory, boolean>>;
}

// [Valores por defecto]: sin fila = todo activo
const DEFAULTS = {
  inApp: true,
  email: true,
  categories: {} as Record<string, boolean>,
};

// [toView]: fila (o nada) → vista completa | las categorías ALWAYS_ON salen siempre activas | Función pura
export function toView(
  p: Pick<NotificationPreference, 'inApp' | 'email' | 'categories'> | null,
): PreferencesView {
  const src = p ?? DEFAULTS;
  const categories = Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((c) => [
      c,
      ALWAYS_ON.has(c) || src.categories[c] !== false,
    ]),
  ) as Record<NotificationCategory, boolean>;
  return {
    inApp: src.inApp,
    email: src.email,
    categories,
    locked: [...ALWAYS_ON],
  };
}

@Injectable()
export class NotificationPreferencesUseCase {
  constructor(
    @InjectRepository(NotificationPreference)
    private readonly repo: Repository<NotificationPreference>,
  ) {}

  async get(userId: string): Promise<PreferencesView> {
    return toView(await this.repo.findOneBy({ userId }));
  }

  // [save]: upsert · solo se guardan las categorías DESACTIVADAS (y nunca una ALWAYS_ON) | `save` (TypeORM) con PK = inserta o actualiza
  async save(
    userId: string,
    input: PreferencesInput,
  ): Promise<PreferencesView> {
    const current = toView(await this.repo.findOneBy({ userId }));
    const merged = { ...current.categories, ...input.categories };
    const disabled = Object.fromEntries(
      NOTIFICATION_CATEGORIES.filter(
        (c) => !ALWAYS_ON.has(c) && merged[c] === false,
      ).map((c) => [c, false]),
    );
    const saved = await this.repo.save(
      this.repo.create({
        userId,
        inApp: input.inApp ?? current.inApp,
        email: input.email ?? current.email,
        categories: disabled,
      }),
    );
    return toView(saved);
  }

  // [allows]: ¿se entrega por la campana / por correo? | seguridad (ALWAYS_ON) siempre por los dos canales
  async allows(
    userId: string,
    category: NotificationCategory,
  ): Promise<{ inApp: boolean; email: boolean }> {
    if (ALWAYS_ON.has(category)) return { inApp: true, email: true };
    const v = await this.get(userId);
    const on = v.categories[category];
    return { inApp: on && v.inApp, email: on && v.email };
  }
}
