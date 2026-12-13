import { createHash } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

// Reuses citations and summaries already recorded in docs/pseo-data-research-and-architecture.md.
// These are candidates only; this seed deliberately does not approve legal rules.
const SEED_VERSION = 'research-baseline-2026-12-07';
const RUN_FINGERPRINT = 'legal-candidates-us-copyright-v1';

export const LEGAL_CANDIDATES = [
  {
    sourceKey: 'uscode-title17-section201',
    publisher: 'U.S. House Office of the Law Revision Counsel',
    url: 'https://uscode.house.gov/us/usc/119-134/t17/s201/',
    ruleKey: 'us-17-usc-201',
    citation: '17 U.S.C. § 201',
    summary: 'Candidate summary: copyright initial ownership, work-made-for-hire, and transfer provisions. Recheck official current text and legal applicability before approval.',
    locator: '17 U.S.C. § 201(a), (b), (d)',
  },
  {
    sourceKey: 'uscode-title17-section204',
    publisher: 'U.S. House Office of the Law Revision Counsel',
    url: 'https://uscode.house.gov/us/usc/t17/chapter2.html',
    ruleKey: 'us-17-usc-204',
    citation: '17 U.S.C. § 204',
    summary: 'Candidate summary: transfer of copyright ownership generally requires a signed writing by the owner or authorized agent. Recheck official current text and legal applicability before approval.',
    locator: '17 U.S.C. § 204(a)',
  },
] as const;

function sourceHash(citation: string, summary: string): string {
  return createHash('sha256').update(`${SEED_VERSION}\n${citation}\n${summary}`).digest('hex');
}

export async function seedLegalKnowledgeCandidates(db: PrismaClient) {
  const results: Array<{ ruleKey: string; status: string }> = [];

  for (const candidate of LEGAL_CANDIDATES) {
    const hash = sourceHash(candidate.citation, candidate.summary);
    const source = await db.pseoSource.upsert({
      where: { sourceKey: candidate.sourceKey },
      create: {
        sourceKey: candidate.sourceKey,
        domain: 'legal',
        publisher: candidate.publisher,
        sourceType: 'official_us_code',
        canonicalUrl: candidate.url,
        accessMethod: 'official_html_manual_research_seed',
        allowStore: false,
        allowRedistribute: false,
        status: 'active',
      },
      update: { canonicalUrl: candidate.url, status: 'active' },
    });

    const sourceVersion = await db.pseoSourceVersion.upsert({
      where: { sourceId_contentHash: { sourceId: source.id, contentHash: hash } },
      create: {
        sourceId: source.id,
        externalVersion: SEED_VERSION,
        contentHash: hash,
        locatorScheme: 'uscode-citation',
        parserVersion: 'manual-seed-v1',
        status: 'research_snapshot',
      },
      update: {},
    });

    const rule = await db.legalRule.upsert({
      where: { ruleKey_sourceVersionId: { ruleKey: candidate.ruleKey, sourceVersionId: sourceVersion.id } },
      create: {
        ruleKey: candidate.ruleKey,
        jurisdiction: 'US',
        citation: candidate.citation,
        ruleType: 'copyright_candidate',
        ruleSummary: candidate.summary,
        sourceVersionId: sourceVersion.id,
        status: 'candidate',
      },
      update: {},
    });

    await db.legalEvidence.upsert({
      where: {
        legalRuleId_sourceVersionId_locator_evidenceRole: {
          legalRuleId: rule.id,
          sourceVersionId: sourceVersion.id,
          locator: candidate.locator,
          evidenceRole: 'research_candidate',
        },
      },
      create: {
        legalRuleId: rule.id,
        sourceVersionId: sourceVersion.id,
        locator: candidate.locator,
        evidenceSummary: candidate.summary,
        evidenceRole: 'research_candidate',
      },
      update: {},
    });

    results.push({ ruleKey: rule.ruleKey, status: rule.status });
  }

  const source = await db.pseoSource.findUniqueOrThrow({ where: { sourceKey: LEGAL_CANDIDATES[0].sourceKey } });
  await db.pseoIngestRun.upsert({
    where: { sourceId_requestFingerprint: { sourceId: source.id, requestFingerprint: RUN_FINGERPRINT } },
    create: {
      sourceId: source.id,
      runType: 'legal_seed',
      requestFingerprint: RUN_FINGERPRINT,
      finishedAt: new Date(),
      status: 'completed',
      recordsSeen: LEGAL_CANDIDATES.length,
      recordsAccepted: results.length,
    },
    update: {},
  });

  return results;
}
