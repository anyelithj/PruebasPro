import { BadRequestException, Body, Controller, Delete, Get, Headers, Param, ParseUUIDPipe, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import type { Response } from 'express'; // [2026-11-26]: audio de Listening por stream
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsObject, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { CurrentUser, type JwtPayload } from '../../../shared/decorators/current-user.decorator';
import { Public } from '../../../shared/decorators/public.decorator';
import { Roles } from '../../../shared/decorators/roles.decorator';
import { Role } from '../../users/domain/value-objects/role.vo';
import { bearer } from '../../ai/assistant.controller';
import { AssessmentTasksUseCase, ScaleService, ScoresUseCase, SubmitSpeakingUseCase, SubmitWritingUseCase } from '../application/use-cases/assessment.use-cases';
import type { AssessmentTask, Skill } from '../domain/entities/assessment.entity';
import { assertAnswers, LevelSittingUseCase, publicTask } from '../application/use-cases/level-sitting.use-case'; // [2026-11-26 · RF-154/155/159/161]: convocatoria de nivel
// [Controller Assessment · 2026-11-22 · docs/diseno_evaluacion_competencias.md §7]: escala EAD, tareas, enviar redacción, mis resultados y revisión docente
// [Patrón]: Thin Controller + DTO (class-validator) | [Principio]: SRP + mínimo privilegio (@Roles) | [Seguridad]: JwtAuthGuard global; el userId sale del JWT

const SKILLS = ['reading', 'listening', 'writing', 'speaking'] as const;
const LEVEL = /^(A1|A2|B1|B2|C1|C2)$/;
const actorOf = (u: JwtPayload) => ({ id: u.sub, role: u.role });
const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // [Fase 3]: grabación oral ≤ 20 MB (= tope de FastAPI)
const AUDIO_MIME = /^(audio|video)\/[\w.+-]+$/; // webm/opus (Chrome, Firefox) · mp4 (Safari)

export class TaskQuery {
  @IsOptional() @Matches(/^[a-z]{2}$/) language?: string;
  @IsOptional() @Matches(LEVEL) level?: string;
  @IsOptional() @IsIn(SKILLS) skill?: Skill;
}

export class CreateTaskDto {
  @Matches(/^[a-z]{2}$/) language!: string;
  @Matches(LEVEL) level!: string;
  @IsIn(SKILLS) skill!: Skill;
  @IsString() @MinLength(3) @MaxLength(160) title!: string;
  @IsString() @MinLength(10) @MaxLength(1000) prompt!: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(2000) minWords!: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(2000) maxWords!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(5) @Max(600) minSeconds?: number; // [Fase 3 · Speaking]
  @IsOptional() @Type(() => Number) @IsInt() @Min(5) @Max(600) maxSeconds?: number;
  // [2026-11-26 · RF-154/155]: Reading = texto a leer · Listening = texto que el motor de voz lee (oculto) · preguntas cerradas con clave · minutos de la sección
  @IsOptional() @IsString() @MaxLength(6000) passage?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => QuestionDto) questions?: QuestionDto[];
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(120) timeMinutes?: number;
}

// [QuestionDto · 2026-11-26]: pregunta cerrada (opción múltiple o V/F) con el índice de la opción correcta | `class-validator` anidado (`ValidateNested` + `Type`)
export class QuestionDto {
  @IsString() @MinLength(2) @MaxLength(400) prompt!: string;
  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(6) @IsString({ each: true }) @MaxLength(200, { each: true }) options!: string[];
  @Type(() => Number) @IsInt() @Min(0) @Max(5) answer!: number;
}

// [Convocatoria · 2026-11-26]: idioma + nivel del examen de nivel
export class SittingDto {
  @Matches(/^[a-z]{2}$/) language!: string;
  @Matches(LEVEL) level!: string;
}

export class ClosedAnswersDto {
  @IsArray() @ArrayMaxSize(40) answers!: (number | null)[]; // Índice elegido por pregunta (null = sin responder) · se revisa con `assertAnswers`
}

export class SubmitSpeakingDto {
  @IsUUID() taskId!: string;
  @IsOptional() @IsUUID() sittingId?: string; // [2026-11-26]: respuesta dentro de la convocatoria de nivel
}

export class SubmitWritingDto {
  @IsUUID() taskId!: string;
  @IsString() @MinLength(1) @MaxLength(8000) text!: string;
  @IsOptional() @IsUUID() sittingId?: string; // [2026-11-26]: respuesta dentro de la convocatoria de nivel
}

export class ValidateScoreDto {
  @IsOptional() @IsObject() scores?: Record<string, number>; // Criterio → 0–5 (el caso de uso exige nota en todos)
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}

@ApiTags('assessment')
@ApiBearerAuth()
@Controller('assessment')
export class AssessmentController {
  constructor(
    private readonly scale: ScaleService,
    private readonly tasks: AssessmentTasksUseCase,
    private readonly writing: SubmitWritingUseCase,
    private readonly speaking: SubmitSpeakingUseCase,
    private readonly scores: ScoresUseCase,
    private readonly sittings: LevelSittingUseCase, // [2026-11-26]: convocatoria de nivel
  ) {}

  // [checkSitting]: dentro de una convocatoria la tarea es la de SU sección y debe estar abierta y en plazo (antes de gastar CPU en la IA)
  private async checkSitting(u: JwtPayload, sittingId: string | undefined, skill: Skill, taskId: string): Promise<void> {
    if (!sittingId) return;
    const { task } = await this.sittings.assertOpen(actorOf(u), sittingId, skill);
    if (task.id !== taskId) throw new BadRequestException('La consigna no corresponde a esta convocatoria');
  }

  @Public()
  @Get('scale')
  @ApiOperation({ summary: 'Escala EAD 0–210: inicio de cada banda MCER' })
  getScale() {
    return this.scale.scale();
  }

  @Get('tasks')
  @ApiOperation({ summary: 'Tareas de evaluación por idioma, nivel y destreza' })
  // [2026-11-26 · Seguridad]: el alumno nunca recibe la clave de las preguntas ni el texto del audio de Listening (`publicTask`)
  async listTasks(@CurrentUser() u: JwtPayload, @Query() q: TaskQuery) {
    const rows = await this.tasks.list(q);
    return u.role === 'TEACHER' || u.role === 'ADMIN' ? rows : rows.map((t: AssessmentTask) => publicTask(t));
  }

  @Post('tasks')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Crear una tarea de evaluación (docente o admin)' })
  createTask(@CurrentUser() u: JwtPayload, @Body() dto: CreateTaskDto) {
    return this.tasks.create(actorOf(u), dto);
  }

  @Delete('tasks/:id')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Archivar una tarea (soft delete)' })
  archiveTask(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.archive(actorOf(u), id);
  }

  @Post('writing')
  @ApiOperation({ summary: 'Enviar una redacción: la IA propone la rúbrica (nota provisional)' })
  async submitWriting(@CurrentUser() u: JwtPayload, @Body() dto: SubmitWritingDto, @Headers('authorization') auth: string) {
    await this.checkSitting(u, dto.sittingId, 'writing', dto.taskId);
    const score = await this.writing.execute(actorOf(u), dto.taskId, dto.text, bearer(auth));
    if (dto.sittingId) await this.sittings.attach(actorOf(u), dto.sittingId, 'writing', score.id); // [2026-11-26]: la nota queda en la convocatoria
    return score;
  }

  // [Fase 3 · Speaking]: multipart en memoria (Multer sin `dest`) → la grabación nunca toca el disco ni se guarda
  @Post('speaking')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Enviar una grabación: transcripción, fluidez medida y rúbrica propuesta (nota provisional)' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_AUDIO_BYTES } }))
  async submitSpeaking(
    @CurrentUser() u: JwtPayload,
    @UploadedFile() file: { buffer: Buffer; mimetype: string } | undefined,
    @Body() dto: SubmitSpeakingDto,
    @Headers('authorization') auth: string,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('Falta la grabación');
    if (!AUDIO_MIME.test(file.mimetype)) throw new BadRequestException('Formato de audio no admitido');
    await this.checkSitting(u, dto.sittingId, 'speaking', dto.taskId);
    const score = await this.speaking.execute(actorOf(u), dto.taskId, { buffer: file.buffer, mime: file.mimetype }, bearer(auth));
    if (dto.sittingId) await this.sittings.attach(actorOf(u), dto.sittingId, 'speaking', score.id); // [2026-11-26]: la nota queda en la convocatoria
    return score;
  }

  // ───── Convocatoria del examen de nivel · 2026-11-26 · RF-154/155/159/161 ─────
  @Get('sittings/availability')
  @ApiOperation({ summary: '¿Se puede presentar el examen de nivel? (consignas de las 4 destrezas y convocatorias restantes)' })
  sittingAvailability(@CurrentUser() u: JwtPayload, @Query() q: SittingDto) {
    return this.sittings.availability(actorOf(u), q.language, q.level);
  }

  @Get('sittings/me')
  @ApiOperation({ summary: 'Mis convocatorias de nivel' })
  mySittings(@CurrentUser() u: JwtPayload) {
    return this.sittings.mine(actorOf(u));
  }

  @Post('sittings')
  @ApiOperation({ summary: 'Iniciar (o reanudar) la convocatoria única del examen de nivel' })
  startSitting(@CurrentUser() u: JwtPayload, @Body() dto: SittingDto) {
    return this.sittings.start(actorOf(u), dto.language, dto.level);
  }

  @Get('sittings/:id')
  @ApiOperation({ summary: 'Detalle de una convocatoria (dueño, docente o admin)' })
  getSitting(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.sittings.get(actorOf(u), id);
  }

  @Post('sittings/:id/sections/:skill/open')
  @ApiOperation({ summary: 'Abrir una sección: el servidor fija el inicio del cronómetro' })
  openSection(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string, @Param('skill') skill: string) {
    if (!(SKILLS as readonly string[]).includes(skill)) throw new BadRequestException('Destreza no válida');
    return this.sittings.openSection(actorOf(u), id, skill as Skill);
  }

  @Post('sittings/:id/sections/:skill/answers')
  @ApiOperation({ summary: 'Entregar Reading o Listening (corrección por clave, sin LLM)' })
  submitClosed(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string, @Param('skill') skill: string, @Body() dto: ClosedAnswersDto) {
    if (skill !== 'reading' && skill !== 'listening') throw new BadRequestException('Solo Reading y Listening tienen preguntas cerradas');
    return this.sittings.submitClosed(actorOf(u), id, skill, assertAnswers(dto.answers));
  }

  // [RF-155]: cada GET = una reproducción (máx. 2) · audio completo (sin Range) para que el navegador no cuente dos veces | `@Res()` (NestJS): stream manual
  @Get('sittings/:id/listening/audio')
  @ApiOperation({ summary: 'Audio de Listening (máx. 2 reproducciones, sin transcripción)' })
  async listeningAudio(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string, @Headers('authorization') auth: string, @Res() res: Response): Promise<void> {
    const { handle, plays } = await this.sittings.listeningAudio(actorOf(u), id, bearer(auth));
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('Content-Length', String(handle.size));
    res.setHeader('Cache-Control', 'no-store'); // Sin caché: cada reproducción pasa por el contador
    res.setHeader('X-Plays', String(plays));
    (await handle.open()).pipe(res);
  }

  // Rutas estáticas («me», «review») ANTES de «scores/:id»
  @Get('me')
  @ApiOperation({ summary: 'Mis resultados por destreza' })
  mine(@CurrentUser() u: JwtPayload) {
    return this.scores.mine(actorOf(u));
  }

  @Get('review')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Cola de revisión docente (notas provisionales)' })
  queue() {
    return this.scores.queue();
  }

  @Get('scores/:id')
  @ApiOperation({ summary: 'Detalle de un resultado (dueño, docente o admin)' })
  getScore(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.scores.get(actorOf(u), id);
  }

  @Patch('scores/:id')
  @Roles(Role.TEACHER)
  @ApiOperation({ summary: 'Validar o ajustar la rúbrica (motivo obligatorio si cambia)' })
  async validate(@CurrentUser() u: JwtPayload, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ValidateScoreDto) {
    const score = await this.scores.validate(actorOf(u), id, dto);
    await this.sittings.onValidated(id); // [2026-11-26 · RF-159]: si la nota es de una convocatoria → se recalcula (y se certifica si corresponde)
    return score;
  }
}
