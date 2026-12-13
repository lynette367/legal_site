import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePseoPublisher } from '@/lib/pseo/legalReviewAccess';
import { publishReviewedRelease } from '@/lib/pseo/legalWorkflow';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, { params }: { params: { releaseId: string } }) {
  const access = await requirePseoPublisher();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    const body = await request.json();
    if (typeof body?.renderedText !== 'string') return NextResponse.json({ error: 'renderedText is required.' }, { status: 400 });
    return NextResponse.json({ ...(await publishReviewedRelease(prisma, params.releaseId, body.renderedText)), requestedBy: access.email });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Publication gate failed.' }, { status: 422 });
  }
}
