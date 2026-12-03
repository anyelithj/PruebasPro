import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
// [Entity AnnouncementDraft · 2026-11-24]: notificación manual en BORRADOR (Crear notificación → borrador → Gestión la aprueba y la publica)
// Al publicarse, su `id` pasa a ser el `payload.announcementId` de cada copia del fan-out y la fila se borra → misma clave en Gestión antes y después
// [Patrón]: Entity (TypeORM) + máquina de estados borrador → publicado | [Principio]: SRP (la tabla `notifications` solo guarda lo entregado)

@Entity({ name: 'announcement_drafts' })
export class AnnouncementDraft {
  @PrimaryGeneratedColumn('uuid') // `uuid` (PostgreSQL gen_random_uuid)
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  title!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  href!: string | null; // Ruta interna («/…») o null

  @Column({ type: 'varchar', length: 10 })
  target!: 'user' | 'role' | 'all'; // Destino elegido al crearla

  @Column({ type: 'varchar', length: 20, nullable: true })
  role!: string | null; // Solo con target = role

  @Column({ type: 'uuid', name: 'user_id', nullable: true })
  userId!: string | null; // Solo con target = user

  @Column({ type: 'boolean', default: false })
  email!: boolean; // Además por correo al publicarla

  @Column({ type: 'uuid', name: 'created_by' })
  createdBy!: string; // ADMIN que la redactó (auditoría)

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
