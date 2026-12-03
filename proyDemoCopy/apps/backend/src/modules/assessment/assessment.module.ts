import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssessmentTasksUseCase, ScaleService, ScoresUseCase, SubmitSpeakingUseCase, SubmitWritingUseCase } from './application/use-cases/assessment.use-cases';
import { AssessmentTask, FluencyBand, LevelSitting, RubricDescriptor, ScaleAnchor, SkillScore } from './domain/entities/assessment.entity';
import { LevelSittingUseCase } from './application/use-cases/level-sitting.use-case'; // [2026-11-26 · RF-154/155/159/161]: convocatoria de nivel
import { AudioModule } from '../audio/audio.module'; // [RF-155]: audio TTS cacheado para Listening
import { SPEAKING_RUBRIC } from './domain/speaking-rubric.port';
import { SpeakingRubricClient } from './infrastructure/ai/speaking-rubric-client.adapter';
import { WRITING_RUBRIC } from './domain/writing-rubric.port';
import { WritingRubricClient } from './infrastructure/ai/writing-rubric-client.adapter';
import { AssessmentController } from './presentation/assessment.controller';
// [AssessmentModule · 2026-11-22 · Fases 1–2 de docs/diseno_evaluacion_competencias.md]: escala EAD y Writing con rúbrica MCER del LLM propio + revisión docente
// [Patrón]: Module + DI Container + Ports & Adapters (WRITING_RUBRIC → FastAPI) | [Principio]: DIP + SRP

@Module({
  imports: [TypeOrmModule.forFeature([ScaleAnchor, RubricDescriptor, AssessmentTask, SkillScore, FluencyBand, LevelSitting]), HttpModule, AudioModule],
  controllers: [AssessmentController],
  providers: [
    ScaleService,
    AssessmentTasksUseCase,
    SubmitWritingUseCase,
    SubmitSpeakingUseCase, // [Fase 3]: Speaking
    ScoresUseCase,
    LevelSittingUseCase,
    { provide: WRITING_RUBRIC, useClass: WritingRubricClient }, // [Wire-up Port → Adapter]
    { provide: SPEAKING_RUBRIC, useClass: SpeakingRubricClient },
  ],
  exports: [ScaleService], // Fases siguientes (Reading/Listening, certificado de nivel) reutilizan la escala
})
export class AssessmentModule {}
