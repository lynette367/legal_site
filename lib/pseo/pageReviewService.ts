import type { Prisma, PrismaClient } from '@prisma/client';
import {
  LEGAL_REVIEW_ENGINE_VERSION,
  reviewLegalContent,
  sha256,
} from './legalReview.ts';
import { loadPublishableLegalRules } from './publishableLegalKnowledge.ts';

type ReviewPageInput = {
  pageKey: string;
  slug: string;
  payload: Prisma.InputJsonValue;
  /** Exact text assembled from the page renderer; only this is scanned. */
  renderedText: string;
};

type ReviewPageOptions = { keepDraft?: boolean };

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(',')}}`;
}

/**
 * Idempotently snapshots page data and runs the deterministic review once per
 * content release + approved legal KB revision + scanner version. It never
 * publishes a page and never invokes an AI or external service.
 */
export async function reviewPageRelease(db: PrismaClient, input: ReviewPageInput, options: ReviewPageOptions = {}) {
  return db.$transaction(async (tx) => {
    const payloadHash = await sha256(stableJson(input.payload));
    let release = await tx.pseoContentRelease.findUnique({
      where: { pageKey_payloadHash: { pageKey: input.pageKey, payloadHash } },
    });

    if (!release) {
      const latest = await tx.pseoContentRelease.findFirst({
        where: { pageKey: input.pageKey },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      release = await tx.pseoContentRelease.create({
        data: {
          pageKey: input.pageKey,
          slug: input.slug,
          version: (latest?.version ?? 0) + 1,
          payloadHash,
          payload: input.payload,
          status: 'draft',
        },
      });
    }

    const rules = await loadPublishableLegalRules(tx);
    const report = await reviewLegalContent({
      content: input.renderedText,
      rules,
    });
    const uniqueReview = {
      contentReleaseId_contentHash_legalKbRevision_reviewEngineVersion: {
        contentReleaseId: release.id,
        contentHash: report.contentHash,
        legalKbRevision: report.legalKbRevision,
        reviewEngineVersion: report.reviewEngineVersion,
      },
    };
    const cached = await tx.pageLegalReview.findUnique({ where: uniqueReview });
    if (cached) return { release, review: cached, cacheHit: true };

    const prior = await tx.pageLegalReview.findFirst({
      where: { contentReleaseId: release.id },
      orderBy: { startedAt: 'desc' },
      select: { legalKbRevision: true },
    });
    if (prior && prior.legalKbRevision !== report.legalKbRevision && ['ai_approved', 'approved', 'published'].includes(release.status)) {
      release = await tx.pseoContentRelease.update({
        where: { id: release.id },
        data: { status: 'review_stale', approvedAt: null, approvedBy: null, publishedAt: null },
      });
    }

    const review = await tx.pageLegalReview.create({
      data: {
        contentReleaseId: release.id,
        contentHash: report.contentHash,
        legalKbRevision: report.legalKbRevision,
        reviewEngineVersion: LEGAL_REVIEW_ENGINE_VERSION,
        status: report.status,
        riskLevel: report.riskLevel,
        report: report as unknown as Prisma.InputJsonValue,
        completedAt: new Date(),
        claims: {
          create: report.claims.map(({ claim, status, matchedRules }) => ({
            claimKey: claim.key,
            claimText: claim.text,
            locator: claim.locator,
            claimType: claim.claimType,
            riskLevel: claim.riskLevel,
            analysis: { status, matchedRuleIds: matchedRules.map((rule) => rule.id) },
            status,
            dependencies: {
              create: matchedRules.map((rule) => ({
                legalRuleId: rule.id,
                sourceVersionId: rule.sourceVersionId,
                dependencyRole: 'citation_match',
                applicabilityResult: 'requires_ai_review',
                ruleStatusAtReview: rule.status,
              })),
            },
          })),
        },
      },
    });

    const updatedRelease = await tx.pseoContentRelease.update({
      where: { id: release.id },
      data: {
        status: options.keepDraft ? 'draft' : report.status === 'blocked' ? 'blocked' : 'review_pending',
        lastReviewedAt: new Date(),
      },
    });
    return { release: updatedRelease, review, cacheHit: false };
  }, { maxWait: 10_000, timeout: 30_000 });
}

