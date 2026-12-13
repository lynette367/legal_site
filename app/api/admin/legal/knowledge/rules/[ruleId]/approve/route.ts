import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireLegalReviewer } from '@/lib/pseo/legalReviewAccess';
import { approveLegalRule } from '@/lib/pseo/legalWorkflow';

export const runtime = 'nodejs';

export async function POST(request: NextRequest, { params }: { params: { ruleId: string } }) {
  const access = await requireLegalReviewer();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  try {
    const body = await request.json();
    const rule = await approveLegalRule(prisma, {
      ruleId: params.ruleId,
      reviewerEmail: access.email,
      notes: String(body?.notes ?? ''),
      citation: typeof body?.citation === 'string' ? body.citation : undefined,
      jurisdiction: typeof body?.jurisdiction === 'string' ? body.jurisdiction : undefined,
      effectiveFrom: typeof body?.effectiveFrom === 'string' || body?.effectiveFrom === null ? body.effectiveFrom : undefined,
      effectiveTo: typeof body?.effectiveTo === 'string' || body?.effectiveTo === null ? body.effectiveTo : undefined,
      attestations: body?.attestations ?? {},
    });
    return NextResponse.json({ rule });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Rule approval failed.' }, { status: 422 });
  }
}
