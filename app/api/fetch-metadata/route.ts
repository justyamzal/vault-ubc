// app/api/fetch-metadata/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { fetchMetadata } from '@/lib/fetch-metadata';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url } = body;

    if (!url || !URL.canParse(url)) {
      return NextResponse.json({ success: false, error: 'Valid URL is required' }, { status: 400 });
    }

    console.log(`[Vault] Fetching metadata for: ${url}`);
    const metadata = await fetchMetadata(url);

    return NextResponse.json(metadata);

  } catch (error: any) {
    console.error('[Fetch Metadata API Error]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}