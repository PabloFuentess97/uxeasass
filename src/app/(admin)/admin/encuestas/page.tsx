import type { Metadata } from 'next';
import { Frown, Meh, Smile } from 'lucide-react';
import { requireStaff } from '@/lib/auth/rbac';
import { getSurveyStats } from '@/lib/surveys/service';
import { SurveysTable } from './surveys-table';

export const metadata: Metadata = { title: 'Encuestas de satisfacción' };
export default async function SurveysPage() {
  await requireStaff();
  const stats = await getSurveyStats();
  const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
  const groups = [
    {
      label: 'Detractores (0–6)',
      count: stats.distribution.detractors,
      Icon: Frown,
      tone: 'text-[var(--color-danger)]',
    },
    {
      label: 'Pasivos (7–8)',
      count: stats.distribution.passives,
      Icon: Meh,
      tone: 'text-[var(--color-warning)]',
    },
    {
      label: 'Promotores (9–10)',
      count: stats.distribution.promoters,
      Icon: Smile,
      tone: 'text-[var(--color-success)]',
    },
  ];
  return (
    <div className="flex flex-col gap-8 px-4 py-8 md:px-6 lg:px-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--color-fg-strong)] md:text-3xl">
          Encuestas de satisfacción
        </h1>
        <p className="mt-2 text-sm text-[var(--color-fg-muted)]">
          Valoraciones de la atención recibida en los tickets.
        </p>
      </header>
      <dl className="grid grid-cols-1 gap-6 border-y border-[var(--color-border)] py-6 sm:grid-cols-3">
        {[
          { label: 'Respuestas', value: number.format(stats.total) },
          {
            label: 'Puntuación media',
            value: stats.total ? `${number.format(stats.average)}/10` : 'Sin respuestas',
          },
          {
            label: 'NPS (−100 a +100)',
            value: stats.total
              ? `${stats.nps > 0 ? '+' : ''}${number.format(stats.nps)}`
              : 'Sin respuestas',
          },
        ].map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-[var(--color-fg-muted)]">{label}</dt>
            <dd className="tnum mt-1 text-2xl font-semibold text-[var(--color-fg-strong)]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <section aria-label="Distribución de respuestas">
        <ul className="flex flex-wrap gap-x-8 gap-y-4">
          {groups.map(({ label, count, Icon, tone }) => (
            <li key={label} className={`flex items-center gap-2 ${tone}`}>
              <Icon aria-hidden className="h-5 w-5" />
              <span>
                {label}: <strong className="tnum">{count}</strong>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-[var(--color-fg-muted)]">
          NPS = porcentaje de promotores − porcentaje de detractores. Estadísticas de todas las
          respuestas.
        </p>
      </section>
      <section aria-labelledby="recent-surveys">
        <h2
          id="recent-surveys"
          className="mb-4 text-lg font-semibold text-[var(--color-fg-strong)]"
        >
          Respuestas recientes (hasta 100)
        </h2>
        <SurveysTable surveys={stats.recent} />
      </section>
    </div>
  );
}
