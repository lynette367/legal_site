import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireLegalReviewer } from '@/lib/pseo/legalReviewAccess';
import { approvePageLegalReview } from '@/lib/pseo/legalWorkflow';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, { params }: { params: { reviewId: string } }) {
  const access = await requireLegalReviewer();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    const body = await request.json();
    if (typeof body?.renderedText !== 'string') return NextResponse.json({ error: 'renderedText is required.' }, { status: 400 });
    const result = await approvePageLegalReview(prisma, { reviewId: params.reviewId, reviewerEmail: access.email, renderedText: body.renderedText, notes: String(body?.notes ?? '') });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Page approval failed.' }, { status: 422 });
  }
}
