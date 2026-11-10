import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getPurchasePdf, PurchaseError } from '@/lib/purchases/service';
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || !['staff_admin', 'staff_agent'].includes(session.user.role))
    return NextResponse.json({ error: 'Acceso no autorizado.' }, { status: 403 });
  try {
    return NextResponse.redirect(await getPurchasePdf((await params).id), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof PurchaseError ? e.message : 'No se pudo descargar el PDF.' },
      { status: e instanceof PurchaseError ? 404 : 503 },
    );
  }
}
