import { getPageServices, type OccupationPackage } from './occupationPackages';

export const PUBLIC_FOOTER_DISCLAIMER = 'For general informational purposes only; this is not legal advice. Verify project details and applicable requirements independently.';

export function getOccupationFaqs(data: OccupationPackage) {
  return [
    ...data.page.faq.filter((faq) => !/law|legal|ownership|license|permission|copyright|rights/i.test(`${faq.q} ${faq.a}`)),
    {
      q: `How do I customize a ${data.occupation.name.toLowerCase()} contract template for my project?`,
      a: 'Choose the closest service, select only the deliverables that apply, then add dates, responsibilities, and project-specific details in the generator. Review and edit the prefilled fields before creating a draft.',
    },
    {
      q: 'What if the project scope changes after work begins?',
      a: 'Discuss how new requests will be reviewed, estimated, approved, and scheduled. Record the process and any revised deliverables before continuing with the changed work.',
    },
    {
      q: 'Can I edit the details before generating my contract?',
      a: 'Yes. The selected service and deliverables prefill editable business fields in the existing generator. Review and edit those fields there before creating a draft.',
    },
  ].filter((faq, index, all) => all.findIndex((item) => item.q === faq.q) === index);
}

/** Canonical text inventory used by AI review, publication hash checks, and the public template. */
export function getOccupationRenderedText(data: OccupationPackage) {
  const services = getPageServices(data);
  const text = [
    data.occupation.name,
    data.page.h1,
    data.page.metaTitle,
    data.page.metaDescription,
    `A contract template built around real ${data.occupation.name.toLowerCase()} projects`,
    `Customize a ${data.occupation.name.toLowerCase()} contract around your services, deliverables, schedule, and client expectations.`,
    data.occupation.description.text,
    data.occupation.description.displayAttribution,
    'Home. Contract templates.',
    'Customize My Contract. Choose your service and preview a tailored outline.',
    'Draft outline. Service agreement. Preview.',
    'Services. Deliverables. Timeline. Set project dates. Review. Confirm project details.',
    'Example structure only. Add and review your project details in the contract generator.',
    'Build your project outline. Choose the service you need.',
    'Select the deliverables for this project. Optional. Select the items that match your scope.',
    'Your choices prefill editable business details only.',
    'Plan the details. Questions to settle before work starts.',
    'Use these practical prompts to align expectations. They are planning suggestions, not legal conclusions.',
    'Also discuss. Potential snag.',
    'Start with the work you actually do.',
    'FAQ. contract template guide.',
    'Browse contract templates. Read the occupation guide.',
    PUBLIC_FOOTER_DISCLAIMER,
  ];

  for (const service of services) {
    text.push(service.name, service.summary);
    for (const deliverable of service.deliverables) text.push(deliverable.name, deliverable.description);
    for (const risk of service.commercialRisks) text.push(risk.name, risk.description);
    for (const topic of service.contractTopics) text.push(topic.name, topic.prompt);
  }
  for (const faq of getOccupationFaqs(data)) text.push(faq.q, faq.a);
  // Sort source ids: JSONB storage does not preserve object key order, and the
  // review/publish hash must be stable across database round trips.
  const businessSourceEntries = Object.entries(data.sources)
    .filter(([id]) => id.startsWith('B-') && id !== 'B-USCO-PHOTO')
    .sort(([a], [b]) => a.localeCompare(b));
  for (const [, source] of businessSourceEntries) {
    text.push(source.title, source.url);
  }
  return text.filter(Boolean).join('\n');
}
