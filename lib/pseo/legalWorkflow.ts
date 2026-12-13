import { createHash } from 'node:crypto';

import type { Prisma, PrismaClient } from '@prisma/client';
import { analyzeLegalClaimsWithAi, LEGAL_AI_MODEL, LEGAL_AI_PROMPT_VERSION } from './aiLegalAnalysis';
import {
  evaluatePublicationGate,
  makeLegalKbRevision,
  normalizeCitation,
  sha256,
  type LegalReviewReport,
} from './legalReview';
import { loadCurrentOfficialSection, OfficialSourceError } from './legalSourceVerifier';
import { loadPublishableLegalRules } from './publishableLegalKnowledge';
import { getOccupationRenderedText } from './renderedOccupationText';
import type { OccupationPackage } from './occupationPackages';

function asRecord(value: Prisma.JsonValue | null): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(',')}}`;
}

/** Run a cached full-page legal screen. Passing results receive an explicitly AI-only release status. */
export async function analyzePageLegalReview(db: PrismaClient, reviewId: string) {
  const review = await db.pageLegalReview.findUnique({
    where: { id: reviewId },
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
  if (!review) throw new Error('Legal review was not found.');
  const pageText = getOccupationRenderedText(review.contentRelease.payload as unknown as OccupationPackage);
  if (await sha256(pageText) !== review.contentHash) {
    await db.$transaction(async (tx) => {
      await tx.pageLegalReview.update({ where: { id: review.id }, data: { status: 'blocked', riskLevel: 'high' } });
      await tx.pseoContentRelease.update({ where: { id: review.contentReleaseId }, data: { status: 'review_stale', approvedAt: null, approvedBy: null, publishedAt: null } });
    }, { maxWait: 10_000, timeout: 30_000 });
    throw new Error('Rendered page content differs from the reviewed content hash. Create a new review for the current page.');
  }

  const cited = new Map<string, { sourceVersionId: string; citation: string; jurisdiction: string; approvalStatus: string; technicalSourceStatus: string; canonicalUrl: string; locator: string; hash: string }>();
  const dbRules = await db.legalRule.findMany({ include: { sourceVersion: { include: { source: true } } } });
  for (const claim of review.claims) {
    const citations = [
      ...claim.claimText.matchAll(/\b\d+\s+U\.S\.C\.\s*§{1,2}\s*\d+[\w().-]*/gi),
      ...claim.claimText.matchAll(/\b(?:California|Cal\.)\s+(?:Business\s+and\s+Professions|Civil|Labor)\s+Code\s+§{1,2}\s*[\w().-]+/gi),
      ...claim.claimText.matchAll(/\b(?:SB|AB)\s*\d{1,5}\b/gi),
    ].map((match) => normalizeCitation(match[0]));
    for (const rule of dbRules) {
      if (!citations.includes(normalizeCitation(rule.citation))) continue;
      const version = rule.sourceVersion;
      if (version.status !== 'current' || version.source.status !== 'active' || version.source.domain !== 'legal') continue;
      cited.set(version.id, {
        sourceVersionId: version.id,
        citation: rule.citation,
        jurisdiction: rule.jurisdiction,
        approvalStatus: rule.status,
        technicalSourceStatus: version.status,
        canonicalUrl: version.source.canonicalUrl,
        locator: rule.citation,
        hash: version.contentHash,
      });
    }
    for (const dep of claim.dependencies) {
      const version = dep.rule.sourceVersion;
      if (version.status !== 'current' || version.source.status !== 'active') continue;
      cited.set(version.id, {
        sourceVersionId: version.id,
        citation: dep.rule.citation,
        jurisdiction: dep.rule.jurisdiction,
        approvalStatus: dep.rule.status,
        technicalSourceStatus: version.status,
        canonicalUrl: version.source.canonicalUrl,
        locator: dep.rule.citation,
        hash: version.contentHash,
      });
    }
  }
  const sources = [...cited.values()].sort((a, b) => a.sourceVersionId.localeCompare(b.sourceVersionId));
  const fingerprint = createHash('sha256').update(stableJson({
    contentHash: review.contentHash,
    legalKbRevision: review.legalKbRevision,
    promptVersion: LEGAL_AI_PROMPT_VERSION,
    model: LEGAL_AI_MODEL,
    sources: sources.map(({ sourceVersionId, hash, approvalStatus }) => ({ sourceVersionId, hash, approvalStatus })),
  })).digest('hex');
  const existing = asRecord(review.report).aiAnalysis as Record<string, unknown> | undefined;
  if (existing?.fingerprint === fingerprint && existing.status === 'completed') {
    const finalized = await finalizeAiPageReview(db, review, existing, true);
    if (finalized.decision.status === 'ai_approved') {
      return { ...finalized, publication: await publishReviewedRelease(db, review.contentReleaseId, pageText) };
    }
    return finalized;
  }

  const officialSources = [];
  for (const source of sources) {
    try {
      const verified = await loadCurrentOfficialSection(db, source.sourceVersionId, source.citation);
      officialSources.push({ ...source, officialSectionText: verified.text });
    } catch (error) {
      if (error instanceof OfficialSourceError) {
        throw new Error(`Official legal source requires re-verification: ${error.code}`);
      }
      throw error;
    }
  }

  const analysis = await analyzeLegalClaimsWithAi({
    pageText,
    claims: review.claims.map((claim) => ({ claimKey: claim.claimKey, claimText: claim.claimText, locator: claim.locator })),
    sources: officialSources,
    contentHash: review.contentHash,
    legalKbRevision: review.legalKbRevision,
  });
  const persisted = { ...analysis, fingerprint, sourceVersionIds: sources.map((source) => source.sourceVersionId) };
  const report = { ...asRecord(review.report), aiAnalysis: persisted };
  await db.$transaction(async (tx) => {
    for (const result of analysis.claims) {
      const claim = review.claims.find((item) => item.claimKey === result.claimKey);
      if (!claim) continue;
      await tx.pageLegalClaim.update({
        where: { id: claim.id },
        data: { analysis: { ...asRecord(claim.analysis), ai: result } as Prisma.InputJsonValue },
      });
    }
    await tx.pageLegalReview.update({ where: { id: review.id }, data: { report: report as Prisma.InputJsonValue } });
  }, { maxWait: 10_000, timeout: 30_000 });
  const finalized = await finalizeAiPageReview(db, review, persisted, false);
  if (finalized.decision.status === 'ai_approved') {
    return { ...finalized, publication: await publishReviewedRelease(db, review.contentReleaseId, pageText) };
  }
  return finalized;
}

async function finalizeAiPageReview(
  db: PrismaClient,
  review: { id: string; contentReleaseId: string; status: string; report: Prisma.JsonValue; claims: Array<{ id: string; claimKey: string; status: string; analysis: Prisma.JsonValue; dependencies: Array<{ sourceVersionId: string; rule: { status: string; sourceVersion: { status: string; source: { status: string; domain: string } } } }> }> },
  analysisValue: Record<string, unknown>,
  cacheHit: boolean,
) {
  const analysis = analysisValue as {
    status?: string;
    pageScreening?: string;
    unexpectedLegalClaims?: string[];
    provider?: string;
    model?: string;
    promptVersion?: string;
    analyzedAt?: string;
    claims?: Array<{ claimKey: string; classification: string; riskLevel: string; sourceVersionIds: string[]; unresolvedQuestions: string[] }>;
  };
  const results = new Map((analysis.claims ?? []).map((claim) => [claim.claimKey, claim]));
  const claimsPass = review.claims.every((claim) => {
    const result = results.get(claim.claimKey);
    const sourceBacked = claim.dependencies.some((dependency) =>
      ['candidate', 'approved'].includes(dependency.rule.status)
      && dependency.rule.sourceVersion.status === 'current'
      && dependency.rule.sourceVersion.source.status === 'active'
      && dependency.rule.sourceVersion.source.domain === 'legal'
      && result?.sourceVersionIds.includes(dependency.sourceVersionId),
    );
    if (!result || result.riskLevel !== 'low' || result.unresolvedQuestions.length > 0) return false;
    if (result.classification === 'not_legal_or_contextual') return true;
    return result.classification === 'potentially_supported' && sourceBacked;
  });
  // The deterministic status is read from the stored report because this review's
  // own status column is overwritten by each AI decision (ai_approved/blocked).
  // Same for claim rows: their deterministic match state lives in claim.analysis.
  const deterministicReport = asRecord(review.report);
  const deterministicStatus = typeof deterministicReport.status === 'string' ? deterministicReport.status : review.status;
  const deterministicPass = ['no_claims', 'needs_ai_review'].includes(deterministicStatus)
    && review.claims.every((claim) => claim.status === 'matched_source' || asRecord(claim.analysis).status === 'matched_source');
  const passed = deterministicPass
    && analysis.status === 'completed'
    && analysis.pageScreening === 'pass'
    && (analysis.unexpectedLegalClaims?.length ?? 0) === 0
    && claimsPass;
  const decision = {
    status: passed ? 'ai_approved' : 'blocked',
    provider: analysis.provider ?? 'deepseek',
    model: analysis.model ?? LEGAL_AI_MODEL,
    promptVersion: analysis.promptVersion ?? LEGAL_AI_PROMPT_VERSION,
    analyzedAt: analysis.analyzedAt ?? new Date().toISOString(),
    attorneyReview: 'not_performed',
    reasons: passed ? [] : ['AI or deterministic checks found unsupported, untracked, uncertain, or stale legal content.'],
  };
  await db.$transaction(async (tx) => {
    const latest = await tx.pageLegalReview.findUnique({ where: { id: review.id } });
    if (!latest) throw new Error('Legal review was not found during AI publication decision.');
    const priorReport = asRecord(latest.report);
    const reportClaims = Array.isArray(priorReport.claims) ? priorReport.claims as Array<Record<string, unknown>> : [];
    const updatedReport = {
      ...priorReport,
      claims: reportClaims.map((claim) => ({ ...claim, status: passed ? 'ai_supported' : 'unmatched_blocking' })),
      aiAnalysis: analysis,
      aiDecision: decision,
    } as Prisma.InputJsonValue;
    for (const claim of review.claims) {
      const result = results.get(claim.claimKey);
      if (!result) continue;
      await tx.pageLegalClaim.update({ where: { id: claim.id }, data: { status: passed ? 'ai_supported' : 'blocked' } });
      if (passed) await tx.pageLegalDependency.updateMany({ where: { pageLegalClaimId: claim.id }, data: { applicabilityResult: 'ai_supported' } });
    }
    await tx.pageLegalReview.update({
      where: { id: review.id },
      data: { status: passed ? 'ai_approved' : 'blocked', riskLevel: passed ? 'low' : 'high', completedAt: new Date(), report: updatedReport },
    });
    await tx.pseoContentRelease.update({
      where: { id: review.contentReleaseId },
      data: { status: passed ? 'ai_approved' : 'blocked', approvedAt: null, approvedBy: null, publishedAt: null, lastReviewedAt: new Date() },
    });
  }, { maxWait: 10_000, timeout: 30_000 });
  return { reviewId: review.id, cacheHit, analysis, decision };
}

export async function approveLegalRule(db: PrismaClient, input: {
  ruleId: string;
  reviewerEmail: string;
  notes: string;
  citation?: string;
  jurisdiction?: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  attestations: { sourceVerified: boolean; citationVerified: boolean; jurisdictionVerified: boolean; effectiveDatesChecked: boolean; applicabilityChecked: boolean };
}) {
  const notes = input.notes.trim();
  if (notes.length < 20 || notes.length > 2_000) throw new Error('Counsel notes must be 20–2000 characters.');
  if (input.effectiveFrom === undefined || input.effectiveTo === undefined) throw new Error('Counsel must explicitly record both effective-date fields; use null when no date applies.');
  const attestationKeys = ['sourceVerified', 'citationVerified', 'jurisdictionVerified', 'effectiveDatesChecked', 'applicabilityChecked'] as const;
  if (attestationKeys.some((key) => input.attestations?.[key] !== true)) throw new Error('All legal review attestations are required.');
  const rule = await db.legalRule.findUnique({
    where: { id: input.ruleId },
    include: { sourceVersion: { include: { source: true } }, evidence: true },
  });
  if (!rule) throw new Error('Legal rule was not found.');
  const citation = input.citation?.trim() || rule.citation;
  const jurisdiction = input.jurisdiction?.trim() || rule.jurisdiction;
  if (citation.length > 200 || jurisdiction.length > 100) throw new Error('Citation or jurisdiction exceeds the allowed length.');
  const parseDate = (value: string | null | undefined, existing: Date | null) => {
    if (value === undefined) return existing;
    if (value === null || value === '') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Effective dates must use YYYY-MM-DD.');
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error('Effective date is invalid.');
    return parsed;
  };
  const effectiveFrom = parseDate(input.effectiveFrom, rule.effectiveFrom);
  const effectiveTo = parseDate(input.effectiveTo, rule.effectiveTo);
  if (effectiveFrom && effectiveTo && effectiveFrom > effectiveTo) throw new Error('Effective date range is invalid.');
  const { sourceVersion } = rule;
  if (sourceVersion.status !== 'current' || sourceVersion.source.status !== 'active' || sourceVersion.source.domain !== 'legal') {
    throw new Error('Rule does not use an active current legal source.');
  }
  if (!sourceVersion.source.checkedAt || Date.now() - sourceVersion.source.checkedAt.getTime() > 24 * 60 * 60 * 1000) {
    throw new Error('Re-fetch the official source within 24 hours before approval.');
  }
  const evidence = rule.evidence.find((item) => item.sourceVersionId === sourceVersion.id && item.evidenceRole === 'official_source_locator');
  if (!evidence) throw new Error('Current official-source locator evidence is missing.');
  await loadCurrentOfficialSection(db, sourceVersion.id, evidence.locator);

  return db.$transaction(async (tx) => {
    const currentRule = await tx.legalRule.findUnique({
      where: { id: rule.id },
      include: { sourceVersion: { include: { source: true } } },
    });
    if (!currentRule || currentRule.sourceVersionId !== sourceVersion.id
      || currentRule.sourceVersion.status !== 'current'
      || currentRule.sourceVersion.source.status !== 'active'
      || !currentRule.sourceVersion.source.checkedAt
      || Date.now() - currentRule.sourceVersion.source.checkedAt.getTime() > 24 * 60 * 60 * 1000) {
      throw new Error('Legal source changed during approval. Re-verify before approving.');
    }
    await tx.legalEvidence.update({
      where: { id: evidence.id },
      data: {
        verifiedAt: new Date(),
        verifiedBy: input.reviewerEmail,
        evidenceSummary: `${evidence.evidenceSummary}\nCounsel review: ${notes}`.slice(0, 8_000),
      },
    });
    return tx.legalRule.update({
      where: { id: rule.id },
      data: {
        citation,
        jurisdiction,
        effectiveFrom,
        effectiveTo,
        status: 'approved',
        approvedAt: new Date(),
        approvedBy: input.reviewerEmail,
      },
    });
  });
}

export async function approvePageLegalReview(db: PrismaClient, input: {
  reviewId: string;
  reviewerEmail: string;
  renderedText: string;
  notes: string;
}) {
  if (input.notes.trim().length < 20 || input.notes.trim().length > 2_000) throw new Error('Counsel notes must be 20–2000 characters.');
  const review = await db.pageLegalReview.findUnique({
    where: { id: input.reviewId },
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
  if (!review) throw new Error('Legal review was not found.');
  if (!['no_claims', 'needs_human_review'].includes(review.status)) throw new Error('Only a completed, unblocked deterministic review can be approved.');
  if (await sha256(input.renderedText) !== review.contentHash) throw new Error('Rendered page content has changed since review.');
  const currentRules = await loadPublishableLegalRules(db);
  if (await makeLegalKbRevision(currentRules) !== review.legalKbRevision) throw new Error('Approved legal knowledge changed since review. Re-run review.');
  const report = asRecord(review.report) as unknown as LegalReviewReport;
  if (!Array.isArray(report.claims) || report.claims.length !== review.claims.length) throw new Error('The deterministic review report is incomplete.');
  if (report.claims.some((claim) => claim.status !== 'matched_pending_human')) throw new Error('The deterministic review contains unmatched legal claims.');
  if (review.claims.some((claim) => claim.status !== 'matched_pending_human')) throw new Error('Every stored claim must have a verified rule match.');
  if (review.claims.length > 0) {
    const ai = asRecord(review.report).aiAnalysis as Record<string, unknown> | undefined;
    if (ai?.status !== 'completed') throw new Error('AI triage must be completed before counsel approval.');
  }
  for (const claim of review.claims) {
    if (!claim.dependencies.length) throw new Error(`Claim ${claim.claimKey} has no legal source dependency.`);
    for (const dep of claim.dependencies) {
      const rule = dep.rule;
      if (rule.status !== 'approved' || rule.sourceVersionId !== dep.sourceVersionId || rule.sourceVersion.status !== 'current' || rule.sourceVersion.source.status !== 'active') {
        throw new Error(`Claim ${claim.claimKey} depends on stale or unapproved legal knowledge.`);
      }
    }
  }
  return db.$transaction(async (tx) => {
    const transactionalRules = await loadPublishableLegalRules(tx);
    if (await makeLegalKbRevision(transactionalRules) !== review.legalKbRevision) {
      throw new Error('Approved legal knowledge changed during page approval. Re-run review.');
    }
    const updatedReview = await tx.pageLegalReview.update({
      where: { id: review.id },
      data: {
        status: 'approved',
        reviewedAt: new Date(),
        reviewedBy: input.reviewerEmail,
        report: { ...asRecord(review.report), counselReview: { approved: true, reviewerEmail: input.reviewerEmail, notes: input.notes.trim(), approvedAt: new Date().toISOString() } } as Prisma.InputJsonValue,
      },
    });
    const release = await tx.pseoContentRelease.update({
      where: { id: review.contentReleaseId },
      data: { status: 'approved', approvedAt: new Date(), approvedBy: input.reviewerEmail },
    });
    return { review: updatedReview, release };
  });
}

export async function publishReviewedRelease(db: PrismaClient, releaseId: string, renderedText: string) {
  const currentContentHash = await sha256(renderedText);
  const preflight = await db.pseoContentRelease.findUnique({
    where: { id: releaseId },
    include: { reviews: { orderBy: { startedAt: 'desc' }, take: 1, include: { claims: { include: { dependencies: { include: { rule: true } } } } } } },
  });
  if (!preflight || preflight.reviews.length === 0) throw new Error('Reviewed content release was not found.');
  const preflightReview = preflight.reviews[0];
  const preflightRules = await loadPublishableLegalRules(db);
  const preflightRevision = await makeLegalKbRevision(preflightRules);
  const preflightReport = asRecord(preflightReview.report) as unknown as LegalReviewReport;
  const preflightGate = evaluatePublicationGate({
    releaseStatus: preflight.status,
    reviewStatus: preflightReview.status,
    reviewContentHash: preflightReview.contentHash,
    currentContentHash,
    reviewLegalKbRevision: preflightReview.legalKbRevision,
    currentLegalKbRevision: preflightRevision,
    report: preflightReport,
  });
  if (!preflightGate.allowed) return { published: false, reason: preflightGate.reason };
  for (const claim of preflightReview.claims) {
    for (const dependency of claim.dependencies) {
      try {
        await loadCurrentOfficialSection(db, dependency.sourceVersionId, dependency.rule.citation);
      } catch (error) {
        if (error instanceof OfficialSourceError) {
          await db.pseoContentRelease.update({ where: { id: releaseId }, data: { status: 'blocked', publishedAt: null } });
          return { published: false, reason: `official_source_recheck_failed:${error.code}` };
        }
        throw error;
      }
    }
  }
  return db.$transaction(async (tx) => {
    const release = await tx.pseoContentRelease.findUnique({
      where: { id: releaseId },
      include: { reviews: { orderBy: { startedAt: 'desc' }, take: 1 } },
    });
    if (!release || release.reviews.length === 0) throw new Error('Reviewed content release was not found.');
    const review = release.reviews[0];
    const currentRules = await loadPublishableLegalRules(tx);
    const currentLegalKbRevision = await makeLegalKbRevision(currentRules);
    const report = asRecord(review.report) as unknown as LegalReviewReport;
    if (!Array.isArray(report.claims)) return { published: false, reason: 'review_report_invalid' };
    const gate = evaluatePublicationGate({
      releaseStatus: release.status,
      reviewStatus: review.status,
      reviewContentHash: review.contentHash,
      currentContentHash,
      reviewLegalKbRevision: review.legalKbRevision,
      currentLegalKbRevision,
      report,
    });
    if (!gate.allowed) {
      if (gate.reason === 'content_changed_since_review' || gate.reason === 'legal_knowledge_changed_since_review') {
        await tx.pseoContentRelease.update({ where: { id: release.id }, data: { status: 'review_stale', approvedAt: null, approvedBy: null, publishedAt: null } });
      }
      return { published: false, reason: gate.reason };
    }
    const updated = await tx.pseoContentRelease.update({ where: { id: release.id }, data: { status: 'published', publishedAt: new Date() } });
    return { published: true, release: updated };
  }, { maxWait: 10_000, timeout: 30_000 });
}
