import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePseoPublisher } from '@/lib/pseo/legalReviewAccess';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: { reviewId: string } }) {
  const access = await requirePseoPublisher();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  const review = await prisma.pageLegalReview.findUnique({
    where: { id: params.reviewId },
    include: {
      contentRelease: true,
      claims: {
        include: {
          dependencies: {
            include: {
              rule: { include: { sourceVersion: { include: { source: true } } } },
            },
          },
        },
      },
    },
  });
  if (!review) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
  return NextResponse.json({ review, reviewer: access.email });
}
