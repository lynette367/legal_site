import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePseoPublisher } from '@/lib/pseo/legalReviewAccess';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const access = await requirePseoPublisher();
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  const [sources, rules] = await Promise.all([
    prisma.pseoSource.findMany({ where: { domain: 'legal' }, include: { versions: { orderBy: { retrievedAt: 'desc' }, take: 3 } }, orderBy: { sourceKey: 'asc' } }),
    prisma.legalRule.findMany({ include: { sourceVersion: { include: { source: true } }, evidence: true }, orderBy: [{ ruleKey: 'asc' }, { createdAt: 'desc' }] }),
  ]);
  return NextResponse.json({
    sources: sources.map(({ id, sourceKey, publisher, canonicalUrl, checkedAt, status, versions }) => ({ id, sourceKey, publisher, canonicalUrl, checkedAt, status, versions })),
    rules: rules.map(({ evidence, ...rule }) => ({ ...rule, evidence: evidence.map(({ id, locator, evidenceSummary, evidenceRole, verifiedAt, verifiedBy, sourceVersionId }) => ({ id, locator, evidenceSummary, evidenceRole, verifiedAt, verifiedBy, sourceVersionId })) })),
    reviewer: access.email,
  });
}
