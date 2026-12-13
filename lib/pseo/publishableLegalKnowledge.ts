import type { Prisma, PrismaClient } from '@prisma/client';

import type { LegalRuleCandidate } from './legalReview.ts';

/** Current official-source candidates and approved rules can be evaluated by AI; the rule status itself is never promoted by page review. */
export async function loadPublishableLegalRules(db: PrismaClient | Prisma.TransactionClient): Promise<LegalRuleCandidate[]> {
  const rows = await db.legalRule.findMany({
    include: {
      sourceVersion: { include: { source: true } },
      evidence: true,
    },
    orderBy: [{ ruleKey: 'asc' }, { sourceVersionId: 'asc' }],
  });

  return rows
    .filter((rule) => ['candidate', 'approved'].includes(rule.status)
      && rule.sourceVersion.status === 'current'
      && rule.sourceVersion.source.status === 'active'
      && rule.sourceVersion.source.domain === 'legal'
      && rule.evidence.some((evidence) => evidence.sourceVersionId === rule.sourceVersionId && evidence.evidenceRole === 'official_source_locator'))
    .map((rule) => ({
      id: rule.id,
      citation: rule.citation,
      jurisdiction: rule.jurisdiction,
      status: rule.status,
      sourceVersionId: rule.sourceVersionId,
      ruleType: rule.ruleType,
      ruleSummary: rule.ruleSummary,
      sourceContentHash: rule.sourceVersion.contentHash,
      effectiveFrom: rule.effectiveFrom?.toISOString() ?? null,
      effectiveTo: rule.effectiveTo?.toISOString() ?? null,
    }));
}
