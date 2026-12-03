import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
// [Entity NotificationRule · 2026-11-26 · módulo «Notificaciones automáticas»]: configuración de UN evento automático hecha por el ADMIN
//   (activo, correo, título y cuerpo) · sin fila = valores del catálogo AUTOMATIC_EVENTS | null en email/title/body = valor por defecto
// [Patrón]: Entity (PK natural = clave del evento) + Null Object (sin fila → por defecto) | [Principio]: SRP | [Tecnología]: TypeORM + PostgreSQL

@Entity({ name: 'notification_rules' })
export class NotificationRule {
  @PrimaryColumn({ type: 'varchar', length: 60 })
  event!: string; // Clave del catálogo (p. ej. «exam.passed»)

  @Column({ type: 'boolean', default: true })
  enabled!: boolean; // false = el evento ya no genera avisos para nadie

  @Column({ type: 'boolean', nullable: true })
  email!: boolean | null; // null = el valor por defecto del catálogo

  @Column({ type: 'varchar', length: 200, nullable: true })
  title!: string | null;

  @Column({ type: 'text', nullable: true })
  body!: string | null;

  @Column({ type: 'uuid', name: 'updated_by', nullable: true })
  updatedBy!: string | null; // Auditoría: último ADMIN que lo cambió

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
