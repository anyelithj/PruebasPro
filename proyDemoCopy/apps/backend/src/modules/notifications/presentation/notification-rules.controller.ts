import { Body, Controller, Delete, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { CurrentUser, type JwtPayload } from '../../../shared/decorators/current-user.decorator';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { Role } from '../../users/domain/value-objects/role.vo';
import { NotificationRulesUseCase } from '../application/use-cases/notification-rules.use-case';
// [NotificationRulesController · 2026-11-26 · módulo «Notificaciones automáticas»]: Gestión (solo ADMIN) de los avisos que genera el sistema
//   GET lista · GET detalle · PATCH activar/correo/plantillas · DELETE restaurar valores por defecto
// [Patrón]: Controller (REST) + DTO validado | [Principio]: SRP (separado de la bandeja) + Least Privilege (@Roles ADMIN) | [Tecnología]: NestJS + class-validator

// [DTO]: campos opcionales; `null`/'' en título o cuerpo = plantilla por defecto | `@MaxLength` = columnas de la tabla
export class UpdateRuleBody {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsBoolean() email?: boolean;
  @IsOptional() @IsString() @MaxLength(200) title?: string | null;
  @IsOptional() @IsString() @MaxLength(2000) body?: string | null;
}

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications/rules')
@Roles(Role.ADMIN) // `@Roles` (decorador propio + RolesGuard global): todo el controlador es del ADMIN
export class NotificationRulesController {
  constructor(private readonly rules: NotificationRulesUseCase) {}

  @Get()
  @ApiOperation({ summary: 'Notificaciones automáticas: catálogo con su configuración y avisos enviados en 30 días' })
  list() {
    return this.rules.list();
  }

  @Get(':event')
  @ApiOperation({ summary: 'Detalle de un evento automático' })
  get(@Param('event') event: string) {
    return this.rules.get(event);
  }

  @Patch(':event')
  @ApiOperation({ summary: 'Activar/desactivar, correo y plantillas de un evento automático' })
  update(@Param('event') event: string, @Body() body: UpdateRuleBody, @CurrentUser() u: JwtPayload) {
    return this.rules.update(event, body, u.sub);
  }

  @Delete(':event')
  @ApiOperation({ summary: 'Restaurar los valores por defecto del evento' })
  reset(@Param('event') event: string) {
    return this.rules.reset(event);
  }
}
