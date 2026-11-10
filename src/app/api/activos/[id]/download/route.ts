import { NextRequest, NextResponse } from 'next/server';
import { AssetError, getAssetDownloadUrl } from '@/lib/assets/service';
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const url = await getAssetDownloadUrl(
      (await params).id,
      request.nextUrl.searchParams.get('preview') === '1',
    );
    return NextResponse.redirect(url, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    if (!(error instanceof AssetError)) console.error('[assets.download]', error);
    return NextResponse.json(
      {
        error:
          error instanceof AssetError
            ? error.message
            : 'Descarga no disponible. Inténtalo de nuevo.',
      },
      { status: error instanceof AssetError ? 404 : 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
