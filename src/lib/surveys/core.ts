import { z } from 'zod';

export class SurveyError extends Error {}
export const surveySchema = z.object({
  ticketId: z.uuid(),
  userId: z.uuid(),
  score: z.number().int().min(0).max(10),
  comment: z.string().trim().max(5000).optional(),
});
export type SurveyInput = z.infer<typeof surveySchema>;
export type SurveyRow = {
  id: string;
  ticketId: string;
  ticketNumber: string;
  customerId: string;
  customerName: string;
  score: number;
  comment: string | null;
  createdAt: Date;
};
export type SurveyCounts = {
  total: number;
  average: number;
  detractors: number;
  passives: number;
  promoters: number;
};
export interface SurveyRepository {
  submit(data: SurveyInput): Promise<{ submitted: boolean }>;
  list(limit?: number): Promise<SurveyRow[]>;
  counts(): Promise<SurveyCounts>;
}

export function createSurveyService(
  repository: SurveyRepository,
  authorize: (userId?: string) => Promise<void>,
) {
  return {
    async submitSurvey(input: SurveyInput) {
      const parsed = surveySchema.safeParse(input);
      if (!parsed.success)
        throw new SurveyError(
          'Revisa los datos: elige una puntuación entera de 0 a 10 y un comentario de hasta 5000 caracteres.',
        );
      await authorize(parsed.data.userId);
      return repository.submit(parsed.data);
    },
    async listSurveys() {
      await authorize();
      return repository.list();
    },
    async getSurveyStats() {
      await authorize();
      const [counts, recent] = await Promise.all([repository.counts(), repository.list(100)]);
      return {
        ...counts,
        nps: counts.total ? ((counts.promoters - counts.detractors) * 100) / counts.total : 0,
        distribution: {
          detractors: counts.detractors,
          passives: counts.passives,
          promoters: counts.promoters,
        },
        recent,
      };
    },
  };
}
