import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
// [Entity KnownDevice · 2026-11-26 · aviso «inicio de sesión desde un dispositivo nuevo»]: dispositivos (navegador + sistema) con los que el usuario ya entró
//   Las sesiones (auth_sessions) se borran al vencer → no sirven de historial; esta tabla sí persiste | huella = navegador + SO SIN versión (una actualización no es «nuevo»)
// [Patrón]: Entity (registro de seguridad) | [Principio]: SRP + Privacy by design (solo navegador/SO y la última IP, nunca el UA completo)

@Entity({ name: 'known_devices' })
@Index(['userId', 'fingerprint'], { unique: true })
export class KnownDevice {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId!: string;

  @Column({ type: 'varchar', length: 80 })
  fingerprint!: string; // «chrome|windows»

  @Column({ type: 'varchar', length: 80 })
  label!: string; // «Chrome en Windows» (texto del aviso)

  @Column({ type: 'varchar', length: 64, name: 'last_ip', nullable: true })
  lastIp!: string | null;

  @Column({ type: 'timestamptz', name: 'last_seen_at' })
  lastSeenAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
