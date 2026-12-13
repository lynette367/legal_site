import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePseoPublisher } from '@/lib/pseo/legalReviewAccess';
import { reviewPageRelease } from '@/lib/pseo/pageReviewService';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const access = await requirePseoPublisher();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    const body = await request.json();
    if (typeof body?.pageKey !== 'string' || typeof body?.slug !== 'string' || typeof body?.renderedText !== 'string' || !body?.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
      return NextResponse.json({ error: 'pageKey, slug, object payload and renderedText are required.' }, { status: 400 });
    }
    if (body.pageKey.length > 160 || body.slug.length > 500 || body.renderedText.length > 100_000 || JSON.stringify(body.payload).length > 200_000) {
      return NextResponse.json({ error: 'Page review input exceeds the MVP size limits.' }, { status: 413 });
    }
    const result = await reviewPageRelease(prisma, { pageKey: body.pageKey, slug: body.slug, payload: body.payload, renderedText: body.renderedText });
    return NextResponse.json({ ...result, requestedBy: access.email });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Page review failed.' }, { status: 422 });
  }
}
