import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { reviewPageRelease } from '../lib/pseo/pageReviewService.ts';
import { getOccupationRenderedText } from '../lib/pseo/renderedOccupationText.ts';

const prisma = new PrismaClient();
const packageFiles = [
  ['photographer', new URL('../docs/pseo-mvp/photographer.json', import.meta.url)],
  ['web-developer', new URL('../docs/pseo-mvp/web-developer.json', import.meta.url)],
];

function stableJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
}

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function businessOnly(packageData) {
  const sources = Object.fromEntries(Object.entries(packageData.sources)
    .filter(([id]) => id.startsWith('B-') && id !== 'B-USCO-PHOTO'));
  const isLegalEvidence = (ids = []) => ids.some((id) => id.startsWith('L-') || id === 'B-USCO-PHOTO');
  return {
    schemaVersion: packageData.schemaVersion,
    packageId: packageData.packageId,
    recordStatus: 'draft',
    lastReviewedAt: packageData.lastReviewedAt,
    locale: packageData.locale,
    occupation: packageData.occupation,
    sources,
    services: packageData.services.map((service) => ({
      ...service,
      commercialRisks: service.commercialRisks.filter((risk) => !risk.claimType.includes('legal_review') && !isLegalEvidence(risk.evidenceIds)),
      contractTopics: service.contractTopics.filter((topic) => topic.generatorMapping.mode !== 'user_note_only_not_legal_clause'
        && !topic.claimType.includes('legal_review') && !isLegalEvidence(topic.evidenceIds)),
    })),
    searchDemand: packageData.searchDemand,
    page: packageData.page,
    generatorMapping: packageData.generatorMapping,
    legalContent: { enabled: false, reason: 'Legal content is excluded unless it passes the current official-source and AI publication gate.' },
  };
}

function verifyPackage(packageData, payload) {
  if (packageData.publication.eligible !== false) throw new Error(`${packageData.packageId} is not marked draft.`);
  if (payload.legalContent.enabled !== false) throw new Error(`${packageData.packageId} enables legal content.`);
  const sourceIds = new Set(Object.keys(payload.sources));
  const checkIds = (ids = []) => {
    for (const id of ids) {
      if (!sourceIds.has(id)) throw new Error(`${packageData.packageId} has an unresolvable business evidence ID: ${id}`);
    }
  };
  checkIds(payload.occupation.description.evidenceIds);
  for (const service of payload.services) {
    checkIds(service.evidenceIds);
    for (const deliverable of service.deliverables) checkIds(deliverable.evidenceIds);
    for (const risk of service.commercialRisks) checkIds(risk.evidenceIds);
    for (const topic of service.contractTopics) checkIds(topic.evidenceIds);
  }
}

function getReviewText(payload) {
  return getOccupationRenderedText(payload);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const loaded = [];
  for (const [slug, fileUrl] of packageFiles) {
    const source = JSON.parse(await readFile(fileUrl, 'utf8'));
    const payload = businessOnly(source);
    verifyPackage(source, payload);
    loaded.push({ slug, source, payload, payloadHash: hash(stableJson(payload)) });
  }

  const plan = loaded.map(({ slug, source, payload, payloadHash }) => ({
    slug,
    pageKey: `occupation.${slug}.us-en.v1`,
    releaseSlug: source.publication.canonicalPathProposal.split('/').at(-1),
    payloadHash,
    services: payload.services.length,
    deliverables: payload.services.reduce((sum, service) => sum + service.deliverables.length, 0),
    risks: payload.services.reduce((sum, service) => sum + service.commercialRisks.length, 0),
    contractTopics: payload.services.reduce((sum, service) => sum + service.contractTopics.length, 0),
    businessSources: Object.keys(payload.sources),
    status: 'draft',
  }));
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', records: plan }, null, 2));
  if (!apply) return;

  await prisma.$transaction(async (tx) => {
    const slugs = loaded.map(({ slug }) => slug);
    const packageSourceRows = loaded.flatMap(({ source, payload, payloadHash }) =>
      Object.entries(payload.sources).map(([sourceKey, evidence]) => ({ sourceKey, evidence, packageId: source.packageId, payloadHash })));
    const sourceKeys = [...new Set(packageSourceRows.map((row) => row.sourceKey))];
    const pageKeys = loaded.map(({ slug }) => `occupation.${slug}.us-en.v1`);
    const occupations = await tx.pseoOccupation.findMany({ where: { slug: { in: slugs } } });
    const occupationBySlug = new Map(occupations.map((row) => [row.slug, row]));
    for (const { slug, source, payload } of loaded) {
      const existing = occupationBySlug.get(slug);
      if (existing && (!['draft', 'candidate'].includes(existing.status)
        || existing.name !== source.occupation.name
        || existing.socCode !== source.occupation.onetSocCode
        || existing.taxonomy !== source.occupation.taxonomy
        || existing.summary !== source.occupation.description.text)) {
        throw new Error(`Existing occupation ${slug} conflicts with this draft package; refusing to overwrite it.`);
      }
      if (payload.legalContent.enabled) throw new Error(`Legal content must remain disabled for ${slug}.`);
    }

    const existingSources = await tx.pseoSource.findMany({ where: { sourceKey: { in: sourceKeys } } });
    const sourceByKey = new Map(existingSources.map((row) => [row.sourceKey, row]));
    for (const { sourceKey, evidence } of packageSourceRows) {
      const existing = sourceByKey.get(sourceKey);
      if (existing && (existing.canonicalUrl !== evidence.url || existing.domain !== 'business')) {
        throw new Error(`Registered source ${sourceKey} conflicts with the approved research package.`);
      }
    }

    const existingReleases = await tx.pseoContentRelease.findMany({ where: { pageKey: { in: pageKeys } } });
    for (const { slug, payloadHash } of loaded) {
      const sameRelease = existingReleases.find((row) => row.pageKey === `occupation.${slug}.us-en.v1` && row.payloadHash === payloadHash);
      if (sameRelease && sameRelease.status !== 'draft') throw new Error(`Refusing to change existing ${slug} release status ${sameRelease.status}.`);
    }

    const occupationsToCreate = loaded.filter(({ slug }) => !occupationBySlug.has(slug));
    if (occupationsToCreate.length) await tx.pseoOccupation.createMany({
      data: occupationsToCreate.map(({ slug, source }) => ({
        slug, name: source.occupation.name, socCode: source.occupation.onetSocCode,
        taxonomy: source.occupation.taxonomy, status: 'draft', summary: source.occupation.description.text,
      })), skipDuplicates: true,
    });
    const allOccupations = await tx.pseoOccupation.findMany({ where: { slug: { in: slugs } } });
    const savedOccupationBySlug = new Map(allOccupations.map((row) => [row.slug, row]));

    const servicesToCreate = [];
    for (const { slug, payload } of loaded) {
      const occupation = savedOccupationBySlug.get(slug);
      if (!occupation) throw new Error(`Occupation ${slug} was not written.`);
      for (const service of payload.services) {
        servicesToCreate.push({ occupationId: occupation.id, slug: service.slug, name: service.name, description: service.summary, status: 'draft' });
      }
    }
    const existingServices = await tx.pseoService.findMany({ where: { occupationId: { in: allOccupations.map((row) => row.id) } } });
    const serviceByKey = new Map(existingServices.map((row) => [`${row.occupationId}:${row.slug}`, row]));
    for (const service of servicesToCreate) {
      const existing = serviceByKey.get(`${service.occupationId}:${service.slug}`);
      if (existing && (!['draft', 'candidate'].includes(existing.status) || existing.name !== service.name || existing.description !== service.description)) {
        throw new Error(`Existing service ${service.slug} conflicts with this draft package; refusing to overwrite it.`);
      }
    }
    const missingServices = servicesToCreate.filter((service) => !serviceByKey.has(`${service.occupationId}:${service.slug}`));
    if (missingServices.length) await tx.pseoService.createMany({ data: missingServices, skipDuplicates: true });

    const missingSources = packageSourceRows.filter(({ sourceKey }) => !sourceByKey.has(sourceKey));
    if (missingSources.length) await tx.pseoSource.createMany({
      data: missingSources.map(({ sourceKey, evidence }) => ({
        sourceKey, domain: 'business', publisher: evidence.publisher, sourceType: evidence.sourceType,
        canonicalUrl: evidence.url, licenseName: evidence.license,
        accessMethod: 'existing_research_package_seed_no_live_fetch',
        allowStore: false, allowRedistribute: false, status: 'active',
      })), skipDuplicates: true,
    });
    const allSources = await tx.pseoSource.findMany({ where: { sourceKey: { in: sourceKeys } } });
    const sourceIdByKey = new Map(allSources.map((row) => [row.sourceKey, row.id]));
    const runRows = packageSourceRows.map(({ sourceKey, packageId, payloadHash }) => ({
      sourceId: sourceIdByKey.get(sourceKey),
      runType: 'draft_occupation_package_seed',
      requestFingerprint: `draft-package:${packageId}:${payloadHash}`,
      finishedAt: new Date(), status: 'completed', recordsSeen: 1, recordsAccepted: 1,
    }));
    if (runRows.some((row) => !row.sourceId)) throw new Error('One or more source registry rows are missing.');
    await tx.pseoIngestRun.createMany({ data: runRows, skipDuplicates: true });

    const releasesToCreate = [];
    for (const { slug, source, payload, payloadHash } of loaded) {
      const pageKey = `occupation.${slug}.us-en.v1`;
      if (existingReleases.some((row) => row.pageKey === pageKey && row.payloadHash === payloadHash)) continue;
      const latestVersion = Math.max(0, ...existingReleases.filter((row) => row.pageKey === pageKey).map((row) => row.version));
      releasesToCreate.push({
        pageKey, slug: source.publication.canonicalPathProposal.split('/').at(-1),
        version: latestVersion + 1, payloadHash, payload, status: 'draft',
      });
    }
    if (releasesToCreate.length) await tx.pseoContentRelease.createMany({ data: releasesToCreate, skipDuplicates: true });
  }, { timeout: 30_000 });

  const reviews = [];
  for (const { slug, source, payload, payloadHash } of loaded) {
    const pageKey = `occupation.${slug}.us-en.v1`;
    const release = await prisma.pseoContentRelease.findUnique({ where: { pageKey_payloadHash: { pageKey, payloadHash } } });
    if (!release) throw new Error(`Draft release was not created for ${slug}.`);
    reviews.push(await reviewPageRelease(prisma, {
      pageKey,
      slug: source.publication.canonicalPathProposal.split('/').at(-1),
      payload,
      renderedText: getReviewText(payload),
    }, { keepDraft: true }));
  }

  console.log(JSON.stringify({ result: 'written', occupations: loaded.map(({ slug }) => slug), releaseStatus: 'draft', legalReviews: reviews.map(({ release, review, cacheHit }) => ({ releaseId: release.id, releaseStatus: release.status, reviewId: review.id, reviewStatus: review.status, cacheHit })) }));
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'pSEO seed failed.');
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
