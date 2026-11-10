'use server';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { submitSurvey, SurveyError } from '@/lib/surveys/service';

export type SurveyState = { status: 'idle' | 'success' | 'error'; message?: string };
export async function submitSurveyAction(
  ticketId: string,
  _prev: SurveyState,
  form: FormData,
): Promise<SurveyState> {
  const session = await auth();
  if (!session?.user)
    return { status: 'error', message: 'Inicia sesión para enviar tu valoración.' };
  const rawScore = form.get('score');
  try {
    await submitSurvey({
      ticketId,
      userId: session.user.id,
      score: typeof rawScore === 'string' && rawScore.trim() !== '' ? Number(rawScore) : NaN,
      comment: typeof form.get('comment') === 'string' ? String(form.get('comment')) : undefined,
    });
  } catch (error) {
    return {
      status: 'error',
      message:
        error instanceof SurveyError
          ? error.message
          : 'No se pudo guardar la valoración. Inténtalo de nuevo.',
    };
  }
  revalidatePath(`/area-cliente/tickets/${ticketId}`);
  revalidatePath('/admin/encuestas');
  return { status: 'success' };
}
