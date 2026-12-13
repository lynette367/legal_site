import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractLegalClaims } from '../pseo/legalReview.ts';
import type { OccupationPackage } from '../pseo/occupationPackages.ts';

const readPackage = (slug: string): OccupationPackage => JSON.parse(readFileSync(`docs/pseo-mvp/${slug}.json`, 'utf8')) as OccupationPackage;

function buildVisibleText(data: OccupationPackage) {
  const businessSources = new Set<string>(Object.keys(data.sources).filter((id) => id.startsWith('B-') && id !== 'B-USCO-PHOTO'));
  for (const id of data.occupation.description.evidenceIds) assert.ok(businessSources.has(id), `occupation source ${id} exists`);
  const legalIds = (ids: string[] = []) => ids.some((id) => id.startsWith('L-') || id === 'B-USCO-PHOTO');
  const services = data.services.map((service) => ({
    ...service,
    commercialRisks: service.commercialRisks.filter((risk) => !risk.claimType.includes('legal_review') && !legalIds(risk.evidenceIds)),
    contractTopics: service.contractTopics.filter((topic) => topic.generatorMapping.mode !== 'user_note_only_not_legal_clause'
      && !topic.claimType.includes('legal_review') && !legalIds(topic.evidenceIds)),
  }));
  const text = [data.page.h1, data.page.intro, data.occupation.description.text];
  for (const service of services) {
    text.push(service.name, service.summary);
    assert.ok(service.evidenceIds.length > 0, `service ${service.id} has evidence`);
    for (const id of service.evidenceIds) assert.ok(businessSources.has(id), `${service.id} source ${id} exists`);
    for (const deliverable of service.deliverables) {
      text.push(deliverable.name, deliverable.description);
      assert.ok(deliverable.evidenceIds.length > 0, `deliverable ${deliverable.id} has evidence`);
      for (const id of deliverable.evidenceIds) assert.ok(businessSources.has(id), `${deliverable.id} source ${id} exists`);
    }
    for (const risk of service.commercialRisks) {
      text.push(risk.name, risk.description);
      assert.ok(risk.evidenceIds.length > 0, `risk ${risk.id} has evidence`);
      for (const id of risk.evidenceIds) assert.ok(businessSources.has(id), `${risk.id} source ${id} exists`);
    }
    for (const topic of service.contractTopics) {
      text.push(topic.name, topic.prompt);
      assert.ok(topic.evidenceIds.length > 0, `topic ${topic.id} has evidence`);
      for (const id of topic.evidenceIds) assert.ok(businessSources.has(id), `${topic.id} source ${id} exists`);
    }
  }
  for (const faq of data.page.faq) {
    if (!/law|legal|ownership|license|permission|copyright|rights/i.test(`${faq.q} ${faq.a}`)) text.push(faq.q, faq.a);
  }
  return text.join('\n');
}

for (const slug of ['photographer', 'web-developer']) {
  test(`${slug} is a traceable draft page with legal content disabled and no detected legal claims`, () => {
    const data = readPackage(slug);
    assert.equal(data.publication.eligible, false);
    assert.equal(data.page.legalContent.enabled, false);
    assert.ok(data.services.length > 0);
    assert.ok(data.services.every((service) => service.deliverables.length && service.commercialRisks.length && service.contractTopics.length));
    assert.ok(data.searchDemand.terms.every((term) => term.searchVolume === null));
    assert.equal(extractLegalClaims(buildVisibleText(data)).length, 0);
  });
}

test('the two occupations produce distinct service and deliverable content', () => {
  const photographer = readPackage('photographer');
  const developer = readPackage('web-developer');
  assert.notDeepEqual(photographer.services.map((service) => service.name), developer.services.map((service) => service.name));
  assert.ok(photographer.services.some((service) => service.name.includes('photography')));
  assert.ok(developer.services.some((service) => service.name.includes('web')));
});
