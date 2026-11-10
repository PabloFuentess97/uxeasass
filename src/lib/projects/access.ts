import 'server-only';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
export async function requireProjectUser(staff: boolean) {
  const session = await auth();
  if (!session?.user) redirect('/login');
  const allowed = staff ? ['staff_admin', 'staff_agent'] : ['client_admin', 'client_user'];
  if (!allowed.includes(session.user.role)) redirect(staff ? '/area-cliente' : '/admin');
  return session.user;
}
