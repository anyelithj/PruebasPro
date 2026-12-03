import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  CurrentUser,
  type JwtPayload,
} from '../../../shared/decorators/current-user.decorator';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { Role } from '../../users/domain/value-objects/role.vo';
import {
  DeleteNotificationsUseCase,
  ListMyNotificationsUseCase,
  MarkNotificationsReadUseCase,
} from '../application/use-cases/my-notifications.use-case';
import {
  SendAnnouncementUseCase,
  type AnnouncementTarget,
} from '../application/use-cases/send-announcement.use-case';
import { NotificationPreferencesUseCase } from '../application/use-cases/notification-preferences.use-case';
import { ManageAnnouncementsUseCase } from '../application/use-cases/manage-announcements.use-case';
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from '../domain/notification-category';
// [Controller Notifications]: campana del topbar + bandeja /notificaciones (listar, filtrar, paginar, marcar leídas, eliminar) + «Enviar aviso» del ADMIN | [Patrón]: Thin Controller + DTO (class-validator) | [Principio]: SRP + DIP + mínimo privilegio | [Paradigma]: POO + Decoradores
// [Seguridad]: JwtAuthGuard global exige sesión; el userId sale del JWT, nunca del cliente · POST solo ADMIN

// [DTO de consulta]: GET /notifications/me?filter=unread&page=2&limit=20 | `@Type(() => Number)` (class-transformer): la query llega como texto
export class MyNotificationsQuery {
  @IsOptional() @IsIn(['all', 'unread']) filter?: 'all' | 'unread';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
  @IsOptional()
  @IsIn([...NOTIFICATION_CATEGORIES])
  category?: NotificationCategory; // [2026-11-22]: pestaña por categoría
  @IsOptional() @IsString() @MaxLength(100) search?: string; // [2026-11-22]: buscador del historial
}

// [DTO Preferencias · 2026-11-22 · diseño 58.2]: canales + mapa categoría → activa | `IsObject` (class-validator) y las claves se filtran en el caso de uso (solo categorías conocidas)
export class NotificationPreferencesDto {
  @IsOptional() @IsBoolean() inApp?: boolean;
  @IsOptional() @IsBoolean() email?: boolean;
  @IsOptional() @IsObject() categories?: Partial<
    Record<NotificationCategory, boolean>
  >;
}

// [DTO «Enviar aviso»]: destino plano (`target` + `userId`/`role`) → más simple para un formulario HTML que una unión anidada
export class SendAnnouncementDto {
  @IsIn(['user', 'role', 'all']) target!: AnnouncementTarget['kind'];
  @ValidateIf((d: SendAnnouncementDto) => d.target === 'user')
  @IsUUID()
  userId?: string; // `ValidateIf` (class-validator): solo se exige si aplica
  @ValidateIf((d: SendAnnouncementDto) => d.target === 'role')
  @IsEnum(Role)
  role?: Role;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  title!: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  body!: string;
  // [Seguridad]: solo rutas internas ("/algo", nunca "//dominio" ni "https://…") → sin open redirect desde la campana
  @IsOptional()
  @Matches(/^\/(?!\/)[\w\-./?=&#%]*$/)
  @MaxLength(255)
  href?: string;
  @IsOptional() @IsBoolean() email?: boolean;
}

// [toTarget]: DTO plano → unión discriminada del caso de uso | [Paradigma]: Funcional (pura)
// [UpdateAnnouncementDto · 2026-11-23]: corregir un aviso enviado (Gestión → Avisos → Editar) | mismas reglas que al enviarlo
export class UpdateAnnouncementDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  title!: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  body!: string;
  @IsOptional()
  @ValidateIf((d: UpdateAnnouncementDto) => !!d.href) // '' = quitar el enlace
  @Matches(/^\/(?!\/)[\w\-./?=&#%]*$/) // Solo rutas internas (empiezan por «/», nunca «//»)
  @MaxLength(255)
  href?: string;
}

const toTarget = (d: SendAnnouncementDto): AnnouncementTarget =>
  d.target === 'user'
    ? { kind: 'user', userId: d.userId! }
    : d.target === 'role'
      ? { kind: 'role', role: d.role! }
      : { kind: 'all' };

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly listMine: ListMyNotificationsUseCase,
    private readonly markRead: MarkNotificationsReadUseCase,
    private readonly remove: DeleteNotificationsUseCase,
    private readonly announce: SendAnnouncementUseCase,
    private readonly prefs: NotificationPreferencesUseCase,
    private readonly announcements: ManageAnnouncementsUseCase, // [2026-11-23]: CRUD de avisos en Gestión
  ) {}

  // [Gestión → Avisos · 2026-11-23]: GET lista · GET :id · PATCH :id · DELETE :id (solo ADMIN) | `announcements/...` tiene 2 segmentos → no choca con `:id`
  // [POST announcements · 2026-11-24]: «Crear notificación» → BORRADOR (no se entrega) · POST announcements/:id/publish → aprobar y enviar
  @Post('announcements')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Crear una notificación en borrador (ADMIN)' })
  createAnnouncement(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SendAnnouncementDto,
  ) {
    return this.announcements.createDraft(
      {
        target: toTarget(dto),
        title: dto.title,
        body: dto.body,
        href: dto.href,
        email: dto.email,
      },
      user.sub,
    );
  }

  @Post('announcements/:id/publish')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Publicar un borrador: lo entrega a los destinatarios (ADMIN)',
  })
  publishAnnouncement(@Param('id', ParseUUIDPipe) id: string) {
    return this.announcements.publish(id);
  }

  @Get('announcements')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Avisos enviados agrupados (ADMIN)' })
  listAnnouncements() {
    return this.announcements.list();
  }

  @Get('announcements/:id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Detalle de un aviso manual (ADMIN)' }) // [2026-11-26]: el contrato Swagger exige summary en toda operación
  getAnnouncement(@Param('id') id: string) {
    return this.announcements.get(id);
  }

  @Patch('announcements/:id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Editar un aviso en todas las bandejas (ADMIN)' })
  updateAnnouncement(
    @Param('id') id: string,
    @Body() dto: UpdateAnnouncementDto,
  ) {
    return this.announcements.update(id, dto);
  }

  @Delete('announcements/:id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Eliminar un aviso de todas las bandejas (ADMIN)' })
  deleteAnnouncement(@Param('id') id: string) {
    return this.announcements.remove(id);
  }

  // GET /notifications/me → { items, unread, total, page, limit }
  @Get('me')
  @ApiOperation({
    summary: 'Mis notificaciones (filtro, paginación) + contador de no leídas',
  })
  mine(@CurrentUser() user: JwtPayload, @Query() q: MyNotificationsQuery) {
    return this.listMine.execute(user.sub, {
      unreadOnly: q.filter === 'unread',
      page: q.page,
      limit: q.limit,
      category: q.category,
      search: q.search,
    });
  }

  // GET /notifications/preferences → canales y categorías del usuario (sin fila = todo activo) | ruta estática ANTES de ':id'
  @Get('preferences')
  @ApiOperation({ summary: 'Mis preferencias de notificación' })
  preferences(@CurrentUser() user: JwtPayload) {
    return this.prefs.get(user.sub);
  }

  // PUT /notifications/preferences → guarda (las de seguridad no se pueden apagar)
  @Put('preferences')
  @ApiOperation({ summary: 'Guardar mis preferencias de notificación' })
  savePreferences(
    @CurrentUser() user: JwtPayload,
    @Body() dto: NotificationPreferencesDto,
  ) {
    return this.prefs.save(user.sub, dto);
  }

  // PATCH /notifications/me/read → marca todas como leídas (ruta estática ANTES de ':id')
  @Patch('me/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar todas mis notificaciones como leídas' })
  readAll(@CurrentUser() user: JwtPayload) {
    return this.markRead.execute(user.sub);
  }

  // PATCH /notifications/:id/read → marca una | `ParseUUIDPipe` (NestJS): 400 si el id no es UUID
  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar una notificación como leída' })
  readOne(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.markRead.execute(user.sub, id);
  }

  // PATCH /notifications/:id/unread → [2026-11-27]: marcar como NO leída (vuelve a contar en la campana) | `ParseUUIDPipe` (NestJS)
  @Patch(':id/unread')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar una notificación como no leída' })
  unreadOne(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.markRead.unread(user.sub, id);
  }

  // DELETE /notifications/me/read → «Borrar leídas» (ruta estática ANTES de ':id')
  @Delete('me/read')
  @ApiOperation({ summary: 'Eliminar mis notificaciones ya leídas' })
  clearRead(@CurrentUser() user: JwtPayload) {
    return this.remove.execute(user.sub);
  }

  // DELETE /notifications/:id → elimina una propia
  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar una notificación' })
  deleteOne(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.remove.execute(user.sub, id);
  }

  // POST /notifications → aviso manual del ADMIN a un usuario, un rol o todos → { sent }
  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Enviar un aviso (ADMIN): usuario, rol o todos' })
  send(@CurrentUser() user: JwtPayload, @Body() dto: SendAnnouncementDto) {
    return this.announce.execute({
      target: toTarget(dto),
      title: dto.title,
      body: dto.body,
      href: dto.href,
      email: dto.email,
      sentBy: user.sub,
    });
  }
}
