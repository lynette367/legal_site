import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePseoPublisher } from '@/lib/pseo/legalReviewAccess';
import { OfficialSourceError, verifyKnownOfficialSources } from '@/lib/pseo/legalSourceVerifier';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const access = await requirePseoPublisher();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    const body = await request.json();
    const sourceKeys = body?.sourceKeys;
    if (!Array.isArray(sourceKeys) || sourceKeys.length < 1 || sourceKeys.length > 2 || sourceKeys.some((key: unknown) => typeof key !== 'string')) {
      return NextResponse.json({ error: 'Provide one or two registered source keys.' }, { status: 400 });
    }
    return NextResponse.json({ results: await verifyKnownOfficialSources(prisma, sourceKeys) });
  } catch (error) {
    const status = error instanceof OfficialSourceError ? 422 : 500;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Source verification failed.' }, { status });
  }
}
