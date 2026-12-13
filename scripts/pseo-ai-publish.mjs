// Runs the pSEO AI legal review and publication gate for the occupation pages.
// Deterministic review -> DeepSeek full-page screen -> fail-closed publication gate.
// AI approval is recorded as automated screening only (attorneyReview: not_performed);
// unverifiable or uncertain content leaves the release blocked instead of publishing.
//
// Usage: npx dotenv -e .env.local -- node scripts/pseo-ai-publish.mjs
import { register } from 'node:module';

register('./ts-hooks.mjs', import.meta.url);

const { PrismaClient } = await import('@prisma/client');
const { getOccupationPackage, getDatabasePayload } = await import('../lib/pseo/occupationPackages.ts');
const { getOccupationRenderedText } = await import('../lib/pseo/renderedOccupationText.ts');
const { reviewPageRelease } = await import('../lib/pseo/pageReviewService.ts');
const { analyzePageLegalReview } = await import('../lib/pseo/legalWorkflow.ts');

const prisma = new PrismaClient();
const occupations = ['photographer', 'web-developer'];

try {
  const summary = [];
  for (const slug of occupations) {
    const data = getOccupationPackage(slug);
    if (!data) throw new Error(`Unknown occupation package: ${slug}`);
    const payload = getDatabasePayload(data);
    const renderedText = getOccupationRenderedText(data);

    const { release, review, cacheHit } = await reviewPageRelease(prisma, {
      pageKey: `occupation.${slug}.us-en.v1`,
      slug: `${slug}-contract-template`,
      payload,
      renderedText,
    });
    console.log(`[${slug}] release=${release.id} status=${release.status} review=${review.id} reviewStatus=${review.status} cacheHit=${cacheHit}`);

    const deterministicStatus = review.report?.status ?? review.status;
    if (deterministicStatus === 'blocked') {
      summary.push({ slug, published: false, reason: 'deterministic_review_blocked' });
      continue;
    }

    const result = await analyzePageLegalReview(prisma, review.id);
    const publication = result.publication ?? { published: false, reason: 'ai_not_approved' };
    console.log(`[${slug}] aiDecision=${result.decision.status} screening=${result.analysis.pageScreening} published=${publication.published} reason=${publication.reason ?? '-'}`);
    summary.push({
      slug,
      aiDecision: result.decision.status,
      pageScreening: result.analysis.pageScreening,
      unexpectedLegalClaims: result.analysis.unexpectedLegalClaims ?? [],
      published: publication.published === true,
      reason: publication.reason ?? null,
    });
  }
  console.log(JSON.stringify({ summary }, null, 2));
  if (summary.some((item) => !item.published)) process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
