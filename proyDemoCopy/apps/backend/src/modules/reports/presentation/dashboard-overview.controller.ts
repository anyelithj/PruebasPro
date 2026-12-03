import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { Role } from '../../users/domain/value-objects/role.vo';
import {
  DashboardOverviewQuery,
  USER_PAGE_SIZES,
} from '../application/queries/dashboard-overview.query';
// [Controller DashboardOverview · 2026-11-19]: GET /reports/overview?days=7|30|90 → resumen institucional del panel de Reportes (diseño docs/02)
// [Patrón]: Thin Controller | [Principio]: SRP + Least Privilege (`@Roles(ADMIN)` de NestJS) | [Paradigma]: POO + Decoradores

const WINDOWS = [7, 30, 90] as const; // Lista blanca de ventanas de la gráfica

@ApiTags('reports')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('reports/overview')
export class DashboardOverviewController {
  constructor(private readonly overview: DashboardOverviewQuery) {}

  @Get()
  @ApiOperation({
    summary:
      'Resumen institucional (KPIs, actividad, MCER, usuarios, pendientes)',
  })
  get(
    @Query('days') days?: string,
    @Query('upage') upage?: string,
    @Query('ulimit') ulimit?: string,
  ) {
    // Valor fuera de la lista blanca → 7 días (no se pasa texto libre a SQL)
    const d = WINDOWS.find((w) => String(w) === days) ?? 7;
    // [2026-11-23]: paginación de usuarios · tamaño en lista blanca y página entera ≥ 1 (`Number.parseInt` + `Math.max`)
    const limit =
      USER_PAGE_SIZES.find((s) => String(s) === ulimit) ?? USER_PAGE_SIZES[0];
    const page = Math.max(1, Number.parseInt(upage ?? '1', 10) || 1);
    return this.overview.execute(d, page, limit);
  }
}
