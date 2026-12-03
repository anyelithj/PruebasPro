import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
// [Entity NotificationPreference · 2026-11-22 · diseño 58.2]: preferencias de avisos de UN usuario — canales (plataforma, correo) y categorías desactivadas
// Sin fila = todo activado (valores por defecto) → no hace falta sembrar nada | [Patrón]: Entity (1:1 con el usuario, PK = user_id) | [Principio]: SRP
// [Tecnología]: TypeORM · `jsonb` (PostgreSQL) para el mapa de categorías → una categoría nueva no exige migración

@Entity({ name: 'notification_preferences' })
export class NotificationPreference {
  // [PK = usuario]: una sola fila por persona | FK suave (uuid sin @ManyToOne), como `notifications.user_id`
  @PrimaryColumn({ type: 'uuid', name: 'user_id' })
  userId!: string;

  @Column({ type: 'boolean', default: true, name: 'in_app' })
  inApp!: boolean; // Campana + historial + tiempo real

  @Column({ type: 'boolean', default: true })
  email!: boolean; // Correo (además de la campana) cuando el aviso lo pide

  // [categories]: { exams: false, … } → solo se guardan las DESACTIVADAS (lo que no aparece está activo)
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  categories!: Record<string, boolean>;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
