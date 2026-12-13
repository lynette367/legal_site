import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePublicationGate,
  makeLegalKbRevision,
  reviewLegalContent,
} from '../pseo/legalReview.ts';

const approved = {
  id: 'r201', citation: '17 U.S.C. § 201', jurisdiction: 'US', status: 'approved', sourceVersionId: 'sv1',
};
const candidate = { ...approved, id: 'r204', citation: '17 U.S.C. § 204', status: 'candidate', sourceVersionId: 'sv2' };

test('plain business content has no detected legal claims and is not published automatically', async () => {
  const report = await reviewLegalContent({ content: 'The project includes a responsive landing page and launch support.', rules: [] });
  assert.equal(report.status, 'no_claims');
  assert.equal(evaluatePublicationGate({
    releaseStatus: 'draft', reviewStatus: report.status,
    reviewContentHash: report.contentHash, currentContentHash: report.contentHash,
    reviewLegalKbRevision: report.legalKbRevision, currentLegalKbRevision: report.legalKbRevision,
    report,
  }).allowed, false);
});

test('legal assertions without an approved exact citation block publication', async () => {
  const report = await reviewLegalContent({ content: 'The client is legally required to pay all fees within 30 days.', rules: [] });
  assert.equal(report.status, 'blocked');
});

test('candidate citation is matched as a source candidate and sent to AI review, not treated as clearance', async () => {
  const report = await reviewLegalContent({ content: 'See 17 U.S.C. § 204 for copyright transfer.', rules: [candidate] });
  assert.equal(report.status, 'needs_ai_review');
  assert.equal(report.claims[0]?.status, 'matched_source');
});

test('approved exact citation still requires the AI legal screen', async () => {
  const report = await reviewLegalContent({ content: 'See 17 U.S.C. § 201 for ownership rules.', rules: [approved] });
  assert.equal(report.status, 'needs_ai_review');
  assert.equal(report.claims[0]?.status, 'matched_source');
});

test('legal KB revision is order-independent and changes with source version', async () => {
  const other = { ...approved, id: 'r204', citation: '17 U.S.C. § 204', sourceVersionId: 'sv2' };
  assert.equal(await makeLegalKbRevision([approved, other]), await makeLegalKbRevision([other, approved]));
  assert.notEqual(await makeLegalKbRevision([approved]), await makeLegalKbRevision([{ ...approved, sourceVersionId: 'sv-new' }]));
  assert.notEqual(await makeLegalKbRevision([approved]), await makeLegalKbRevision([{ ...approved, status: 'retired' }]));
});

test('publication gate fails closed when content or legal KB revision is stale', async () => {
  const report = await reviewLegalContent({ content: 'Scope and delivery timing are selected by the parties.', rules: [] });
  const aiReport = {
    ...report,
    aiAnalysis: { status: 'completed', pageScreening: 'pass', unexpectedLegalClaims: [], claims: [] },
    aiDecision: { status: 'ai_approved', attorneyReview: 'not_performed' },
  };
  const gate = (currentContentHash: string, currentLegalKbRevision: string, override: Record<string, unknown> = {}) => evaluatePublicationGate({
    releaseStatus: 'ai_approved', reviewStatus: 'ai_approved',
    reviewContentHash: report.contentHash, currentContentHash,
    reviewLegalKbRevision: report.legalKbRevision, currentLegalKbRevision,
    report: { ...aiReport, ...override } as typeof report,
  });
  assert.equal(gate('changed', report.legalKbRevision).reason, 'content_changed_since_review');
  assert.equal(gate(report.contentHash, 'new-kb-revision').reason, 'legal_knowledge_changed_since_review');
  assert.equal(gate(report.contentHash, report.legalKbRevision).allowed, true);
});

test('publication gate rejects AI screening that is missing, failed, or mislabeled as attorney review', async () => {
  const report = await reviewLegalContent({ content: 'Scope and delivery timing are selected by the parties.', rules: [] });
  const base = {
    releaseStatus: 'ai_approved', reviewStatus: 'ai_approved',
    reviewContentHash: report.contentHash, currentContentHash: report.contentHash,
    reviewLegalKbRevision: report.legalKbRevision, currentLegalKbRevision: report.legalKbRevision,
  };
  const aiAnalysis = { status: 'completed', pageScreening: 'pass', unexpectedLegalClaims: [], claims: [] };
  const aiDecision = { status: 'ai_approved', attorneyReview: 'not_performed' };
  const withReport = (report: Record<string, unknown>) => evaluatePublicationGate({ ...base, report: report as typeof report });

  assert.equal(withReport({ ...report, aiAnalysis, aiDecision }).allowed, true);
  assert.equal(withReport({ ...report, aiAnalysis }).reason, 'ai_decision_record_missing_or_mislabeled');
  assert.equal(withReport({ ...report, aiAnalysis, aiDecision: { ...aiDecision, attorneyReview: 'performed' } }).reason, 'ai_decision_record_missing_or_mislabeled');
  assert.equal(withReport({ ...report, aiAnalysis: { ...aiAnalysis, pageScreening: 'block' }, aiDecision }).reason, 'ai_legal_screen_not_passed');
  assert.equal(withReport({ ...report, aiAnalysis: { ...aiAnalysis, unexpectedLegalClaims: ['late fee clause'] }, aiDecision }).reason, 'ai_found_untracked_legal_claims');
});

