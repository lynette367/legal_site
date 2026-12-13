import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePseoPublisher } from '@/lib/pseo/legalReviewAccess';
import { analyzePageLegalReview } from '@/lib/pseo/legalWorkflow';

export const runtime = 'nodejs';

export async function POST(_request: Request, { params }: { params: { reviewId: string } }) {
  const access = await requirePseoPublisher();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    return NextResponse.json({ ...(await analyzePageLegalReview(prisma, params.reviewId)), requestedBy: access.email });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'AI legal triage failed.' }, { status: 422 });
  }
}
