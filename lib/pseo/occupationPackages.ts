import photographerPackage from '@/docs/pseo-mvp/photographer.json';
import webDeveloperPackage from '@/docs/pseo-mvp/web-developer.json';

export type OccupationPackage = typeof photographerPackage;

export const occupationPackages = {
  photographer: photographerPackage,
  'web-developer': webDeveloperPackage as unknown as OccupationPackage,
} as const;

export function getOccupationPackage(slug: string): OccupationPackage | null {
  return slug in occupationPackages
    ? occupationPackages[slug as keyof typeof occupationPackages] as OccupationPackage
    : null;
}

/** Legal sources and legal-rule candidate summaries stay out of the page payload. */
export function getBusinessSources(data: OccupationPackage) {
  return Object.entries(data.sources)
    .filter(([id]) => id.startsWith('B-') && id !== 'B-USCO-PHOTO')
    .map(([id, source]) => ({ id, ...source }));
}

function hasLegalEvidence(evidenceIds: string[] = []) {
  return evidenceIds.some((id) => id.startsWith('L-') || id === 'B-USCO-PHOTO');
}

export function getPageServices(data: OccupationPackage) {
  return data.services.map((service) => ({
    ...service,
    commercialRisks: service.commercialRisks.filter((risk) =>
      !risk.claimType.includes('legal_review') && !hasLegalEvidence(risk.evidenceIds)),
    contractTopics: service.contractTopics.filter((topic) =>
      topic.generatorMapping.mode !== 'user_note_only_not_legal_clause'
      && !topic.claimType.includes('legal_review')
      && !hasLegalEvidence(topic.evidenceIds)),
  }));
}

export function getDatabasePayload(data: OccupationPackage) {
  const businessSources = Object.fromEntries(
    Object.entries(data.sources).filter(([id]) => id.startsWith('B-') && id !== 'B-USCO-PHOTO'),
  );
  return {
    schemaVersion: data.schemaVersion,
    packageId: data.packageId,
    recordStatus: 'draft',
    lastReviewedAt: data.lastReviewedAt,
    locale: data.locale,
    occupation: data.occupation,
    sources: businessSources,
    services: getPageServices(data),
    searchDemand: data.searchDemand,
    page: data.page,
    generatorMapping: data.generatorMapping,
    legalContent: { enabled: false, reason: 'Legal content is excluded unless it passes the current official-source and AI publication gate.' },
  };
}
