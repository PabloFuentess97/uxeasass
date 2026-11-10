import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { auditLog } from '@/lib/db/schema';
import { getClientIp } from '@/lib/rate-limit';
import { normalizeContractIp } from '@/lib/contracts/service';
import { auth } from '@/lib/auth';
import { getPdfUrl, ContractError } from '@/lib/contracts/service';
import { StorageNotConfiguredError } from '@/lib/storage/presigned';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user)
    return NextResponse.json(
      { error: { code: 'UNAUTHORIZED', message: 'Sesión no válida.' } },
      { status: 401 },
    );
  const { id } = await params;
  try {
    const url = await getPdfUrl(id);
    await db.insert(auditLog).values({
      actorUserId: session.user.id,
      action: 'contract.pdf_download',
      entityType: 'contract',
      entityId: id,
      ip: normalizeContractIp(await getClientIp()),
    });
    return NextResponse.redirect(url, {
      status: 302,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    if (error instanceof StorageNotConfiguredError)
      return NextResponse.json(
        { error: { code: 'STORAGE_NOT_CONFIGURED', message: error.message } },
        { status: 503 },
      );
    if (error instanceof ContractError)
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: error.message } },
        { status: 404 },
      );
    console.error('[contracts.pdf]', error);
    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: 'No se ha podido descargar el contrato. Inténtalo de nuevo.',
        },
      },
      { status: 500 },
    );
  }
}
