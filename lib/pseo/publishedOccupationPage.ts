import { prisma } from '@/lib/prisma';
import { evaluatePublicationGate, makeLegalKbRevision, sha256, type LegalReviewReport } from './legalReview';
import { getDatabasePayload, getOccupationPackage, type OccupationPackage } from './occupationPackages';
import { loadPublishableLegalRules } from './publishableLegalKnowledge';
import { getOccupationRenderedText } from './renderedOccupationText';

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(',')}}`;
}

export async function getAiPublishedOccupation(slug: string): Promise<OccupationPackage | null> {
  const data = getOccupationPackage(slug);
  if (!data) return null;
  try {
    const pageKey = `occupation.${slug}.us-en.v1`;
    const payloadHash = await sha256(stableJson(getDatabasePayload(data)));
    const release = await prisma.pseoContentRelease.findUnique({
      where: { pageKey_payloadHash: { pageKey, payloadHash } },
      include: { reviews: { orderBy: { startedAt: 'desc' }, take: 1 } },
    });
    if (!release || release.status !== 'published' || release.reviews.length === 0) return null;
    const review = release.reviews[0];
    const currentTextHash = await sha256(getOccupationRenderedText(data));
    const currentRules = await loadPublishableLegalRules(prisma);
    const currentRevision = await makeLegalKbRevision(currentRules);
    const gate = evaluatePublicationGate({
      releaseStatus: release.status,
      reviewStatus: review.status,
      reviewContentHash: review.contentHash,
      currentContentHash: currentTextHash,
      reviewLegalKbRevision: review.legalKbRevision,
      currentLegalKbRevision: currentRevision,
      report: review.report as unknown as LegalReviewReport,
    });
    return gate.allowed ? data : null;
  } catch {
    return null;
  }
}
