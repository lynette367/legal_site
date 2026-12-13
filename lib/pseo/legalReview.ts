export type LegalRuleCandidate = {
  id: string;
  citation: string;
  jurisdiction: string;
  status: string;
  sourceVersionId: string;
  ruleType?: string;
  ruleSummary?: string;
  sourceContentHash?: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
};

export type ExtractedLegalClaim = {
  key: string;
  text: string;
  locator: string;
  claimType: 'citation' | 'legal_assertion';
  riskLevel: 'high' | 'medium';
};

export type ClaimReview = {
  claim: ExtractedLegalClaim;
  status: 'matched_source' | 'matched_pending_human' | 'ai_supported' | 'unmatched_blocking';
  matchedRules: LegalRuleCandidate[];
};

export type LegalReviewReport = {
  status: 'no_claims' | 'needs_ai_review' | 'needs_human_review' | 'blocked';
  riskLevel: 'none' | 'medium' | 'high';
  contentHash: string;
  legalKbRevision: string;
  reviewEngineVersion: string;
  claims: ClaimReview[];
  limitations: string[];
};

export const LEGAL_REVIEW_ENGINE_VERSION = 'deterministic-v2';

const CITATION_PATTERNS = [
  /\b\d+\s+U\.S\.C\.\s*§{1,2}\s*\d+[\w().-]*/gi,
  /\b(?:California|Cal\.)\s+(?:Business\s+and\s+Professions|Civil|Labor)\s+Code\s+§{1,2}\s*[\w().-]+/gi,
  /\b(?:SB|AB)\s*\d{1,5}\b/gi,
];

const LEGAL_ASSERTION_TERMS =
  /\b(?:law requires|legally required|statutory|under (?:the )?law|pursuant to|must pay|shall pay|is entitled to|liable for|damages|penalt(?:y|ies)|prohibited|void|unenforceable|enforceable|copyright|intellectual property|ownership of (?:the )?(?:work|deliverables|images|code)|work made for hire|copyright transfer|exclusive license|license grant|indemnif(?:y|ication)|liabilit(?:y|ies)|governing law|venue|arbitration|waiver|warrant(?:y|ies)|late fee|cancellation fee|non-refundable|privacy law|data protection|waives? (?:their )?rights)\b/i;

const SENTENCE_SPLIT = /(?<=[.!?])\s+(?=[A-Z0-9])/;

export function normalizeCitation(value: string): string {
  return value
    .toLowerCase()
    .replace(/u\.?\s*s\.?\s*c\.?/g, 'usc')
    .replace(/§{1,2}/g, '§')
    .replace(/[\s.]+/g, '')
    .replace(/[^a-z0-9§]/g, '');
}

export function extractLegalClaims(content: string): ExtractedLegalClaim[] {
  const claims: ExtractedLegalClaim[] = [];
  const seen = new Set<string>();
  const lines = content.split(/\r?\n/);

  lines.forEach((line, lineIndex) => {
    const cleanLine = line.replace(/^\s{0,3}(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/, '').trim();
    if (!cleanLine || cleanLine.startsWith('```')) return;

    for (const [sentenceIndex, sentenceRaw] of cleanLine.split(SENTENCE_SPLIT).entries()) {
      const sentence = sentenceRaw.trim();
      if (!sentence) continue;

      const citations = CITATION_PATTERNS.flatMap((pattern) => [...sentence.matchAll(pattern)].map((m) => m[0]));
      const hasAssertionLanguage = LEGAL_ASSERTION_TERMS.test(sentence);
      if (citations.length === 0 && !hasAssertionLanguage) continue;

      const key = `${lineIndex + 1}:${sentenceIndex + 1}:${sentence.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      claims.push({
        key,
        text: sentence,
        locator: `line:${lineIndex + 1};sentence:${sentenceIndex + 1}`,
        claimType: citations.length > 0 ? 'citation' : 'legal_assertion',
        riskLevel: citations.length > 0 || hasAssertionLanguage ? 'high' : 'medium',
      });
    }
  });

  return claims;
}

export async function sha256(value: string): Promise<string> {
  return createHash('sha256').update(value).digest('hex');
}

export async function makeLegalKbRevision(rules: LegalRuleCandidate[]): Promise<string> {
  const active = rules
    .filter((rule) => ['candidate', 'approved'].includes(rule.status))
    .map((rule) => [
      rule.id,
      normalizeCitation(rule.citation),
      rule.jurisdiction,
      rule.status,
      rule.sourceVersionId,
      rule.ruleType ?? '',
      rule.ruleSummary ?? '',
      rule.sourceContentHash ?? '',
      rule.effectiveFrom ?? '',
      rule.effectiveTo ?? '',
    ].join('\0'))
    .sort();
  return sha256(active.join('\n'));
}

export async function reviewLegalContent(args: {
  content: string;
  rules: LegalRuleCandidate[];
  reviewEngineVersion?: string;
}): Promise<LegalReviewReport> {
  const contentHash = await sha256(args.content);
  const legalKbRevision = await makeLegalKbRevision(args.rules);
  const reviewEngineVersion = args.reviewEngineVersion ?? LEGAL_REVIEW_ENGINE_VERSION;
  const currentRules = args.rules.filter((rule) => ['candidate', 'approved'].includes(rule.status));
  const claims = extractLegalClaims(args.content).map((claim): ClaimReview => {
    const citations = [...claim.text.matchAll(CITATION_PATTERNS[0]), ...claim.text.matchAll(CITATION_PATTERNS[1]), ...claim.text.matchAll(CITATION_PATTERNS[2])].map((m) => normalizeCitation(m[0]));
    const matchedRules = citations.length
      ? currentRules.filter((rule) => citations.some((citation) => citation === normalizeCitation(rule.citation)))
      : [];
    const status = matchedRules.length > 0 ? 'matched_source' : 'unmatched_blocking';
    return { claim, status, matchedRules };
  });

  const hasUnmatched = claims.some((claim) => claim.status === 'unmatched_blocking');
  return {
    status: claims.length === 0 ? 'no_claims' : hasUnmatched ? 'blocked' : 'needs_ai_review',
    riskLevel: claims.length === 0 ? 'none' : 'high',
    contentHash,
    legalKbRevision,
    reviewEngineVersion,
    claims,
    limitations: [
      'Deterministic lexical scan only; it can miss legal claims and does not establish legal correctness.',
      'Exact citation matching is a candidate link, not proof that the wording or applicability is supported.',
      'Deterministic detection may miss legal content; an AI review of the full page is still required.',
      'AI approval is automated screening, not attorney review, legal advice, or a guarantee of legal correctness.',
    ],
  };
}

/** Final fail-closed check; application code must call this immediately before publish. */
export function evaluatePublicationGate(input: {
  releaseStatus: string;
  reviewStatus: string;
  reviewContentHash: string;
  currentContentHash: string;
  reviewLegalKbRevision: string;
  currentLegalKbRevision: string;
  report: LegalReviewReport;
}): { allowed: boolean; reason: string } {
  if (input.reviewContentHash !== input.currentContentHash) return { allowed: false, reason: 'content_changed_since_review' };
  if (input.reviewLegalKbRevision !== input.currentLegalKbRevision) return { allowed: false, reason: 'legal_knowledge_changed_since_review' };
  if (['ai_approved', 'published'].includes(input.releaseStatus) && input.reviewStatus === 'ai_approved') {
    const ai = (input.report as LegalReviewReport & { aiAnalysis?: { status?: string; pageScreening?: string; unexpectedLegalClaims?: string[]; claims?: Array<{ classification?: string; riskLevel?: string; unresolvedQuestions?: string[] }> } }).aiAnalysis;
    const aiDecision = (input.report as LegalReviewReport & { aiDecision?: { status?: string; attorneyReview?: string } }).aiDecision;
    if (aiDecision?.status !== 'ai_approved' || aiDecision.attorneyReview !== 'not_performed') return { allowed: false, reason: 'ai_decision_record_missing_or_mislabeled' };
    if (ai?.status !== 'completed' || ai.pageScreening !== 'pass') return { allowed: false, reason: 'ai_legal_screen_not_passed' };
    if ((ai.unexpectedLegalClaims?.length ?? 0) > 0) return { allowed: false, reason: 'ai_found_untracked_legal_claims' };
    if (input.report.claims.some((claim) => claim.status !== 'ai_supported')) return { allowed: false, reason: 'legal_claim_not_ai_supported' };
    if (ai.claims?.some((claim) => !['potentially_supported', 'not_legal_or_contextual'].includes(String(claim.classification)) || claim.riskLevel !== 'low' || (claim.unresolvedQuestions?.length ?? 0) > 0)) {
      return { allowed: false, reason: 'ai_claim_review_uncertain' };
    }
    return { allowed: true, reason: 'ai_review_matches_current_content_and_legal_kb' };
  }
  const counselReview = (input.report as LegalReviewReport & { counselReview?: { approved?: boolean } }).counselReview;
  if (input.releaseStatus === 'approved' && input.reviewStatus === 'approved' && counselReview?.approved === true
    && input.report.claims.every((claim) => claim.status === 'matched_pending_human')) {
    return { allowed: true, reason: 'legacy_counsel_review_matches_current_content_and_legal_kb' };
  }
  return { allowed: false, reason: 'release_not_ai_or_counsel_approved' };
}
import { createHash } from 'node:crypto';

