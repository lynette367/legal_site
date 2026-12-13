'use client';

import { useMemo, useState } from 'react';
import { getPageServices, type OccupationPackage } from '@/lib/pseo/occupationPackages';
import { getOccupationFaqs, PUBLIC_FOOTER_DISCLAIMER } from '@/lib/pseo/renderedOccupationText';

type PageService = ReturnType<typeof getPageServices>[number];

const buttonStyle = 'inline-flex min-h-12 items-center justify-center bg-violet-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-800 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:ring-offset-2';
const mutedButtonStyle = 'inline-flex min-h-11 items-center justify-center px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-violet-600 focus:ring-offset-2';
const stopWords = new Set(['about', 'after', 'agreed', 'also', 'before', 'both', 'client', 'could', 'define', 'included', 'may', 'project', 'should', 'that', 'their', 'there', 'these', 'this', 'what', 'when', 'where', 'with', 'will', 'work', 'your', 'from', 'which', 'such', 'into', 'during', 'they', 'them', 'then', 'have', 'each', 'other', 'whether', 'state', 'identify', 'confirm', 'decide', 'specify', 'list', 'agree', 'set', 'parties']);

function words(value: string) {
  return new Set(value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word.length > 3 && !stopWords.has(word)).map((word) => word.endsWith('s') ? word.slice(0, -1) : word));
}

/** Pair related commercial risks and planning topics deterministically, without AI or per-occupation rules. */
function getProjectPrompts(service: PageService) {
  const availableTopics = new Set(service.contractTopics);
  const items = service.commercialRisks.map((risk) => {
    const riskWords = words(`${risk.name} ${risk.description}`);
    let bestTopic: (typeof service.contractTopics)[number] | undefined;
    let bestScore = 0;

    for (const topic of availableTopics) {
      const topicWords = words(`${topic.name} ${topic.prompt}`);
      const overlap = [...riskWords].filter((word) => topicWords.has(word)).length;
      const score = overlap / Math.max(1, Math.min(riskWords.size, topicWords.size));
      if (overlap > 0 && score > bestScore) {
        bestScore = score;
        bestTopic = topic;
      }
    }

    if (bestTopic && bestScore >= 0.12) availableTopics.delete(bestTopic);
    else bestTopic = undefined;

    return {
      id: risk.id,
      heading: risk.name,
      context: risk.description,
      question: bestTopic?.name ?? 'What should both sides confirm before work begins?',
      action: bestTopic?.prompt ?? 'Discuss the scope, responsibilities, and next steps with your client, then record the details that apply to this project.',
    };
  });

  for (const topic of availableTopics) {
    items.push({
      id: topic.id,
      heading: topic.name,
      context: '',
      question: 'A project detail to settle',
      action: topic.prompt,
    });
  }

  return items;
}

export default function OccupationContractTemplate({ data, isPublished = false }: { data: OccupationPackage; isPublished?: boolean }) {
  const services = useMemo(() => getPageServices(data), [data]);
  const [selectedServiceId, setSelectedServiceId] = useState(services[0]?.id ?? '');
  const [selectedDeliverableIds, setSelectedDeliverableIds] = useState<string[]>([]);
  const service = useMemo(
    () => services.find((item) => item.id === selectedServiceId) ?? services[0],
    [services, selectedServiceId],
  );
  const projectPrompts = useMemo(() => service ? getProjectPrompts(service) : [], [service]);

  if (!service) return null;

  const selectedDeliverables = service.deliverables.filter((item) => selectedDeliverableIds.includes(item.id));
  const toggleDeliverable = (id: string) => {
    setSelectedDeliverableIds((selected) => selected.includes(id)
      ? selected.filter((item) => item !== id)
      : [...selected, id]);
  };

  const generatorHref = () => {
    const details = [
      `Selected service: ${service.name}`,
      ...selectedDeliverables.map((item) => `User-selected project item: ${item.name}`),
    ].join('\n');
    const query = new URLSearchParams({
      pseoProfession: data.occupation.slug,
      serviceTitle: service.name,
      serviceDetails: details,
    });
    return `/contracts/generator?${query.toString()}#generator-form`;
  };

  const businessSources = Object.entries(data.sources)
    .filter(([id]) => id.startsWith('B-') && id !== 'B-USCO-PHOTO')
    .map(([id, source]) => ({ id, ...source }));
  const faqs = getOccupationFaqs(data);

  const guideHref = `/guides/${data.occupation.slug}s`;

  return (
    <main className="-mx-6 min-h-screen w-screen max-w-none min-w-0 overflow-x-clip bg-white text-slate-950">
      {!isPublished && <div className="bg-slate-950 text-slate-200">
        <div className="mx-auto flex w-[calc(100vw-6rem)] max-w-[300px] flex-col gap-1 py-2.5 text-xs sm:w-full sm:max-w-6xl sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span><strong className="font-semibold text-white">Preview</strong><span className="mx-2 text-slate-500">/</span>Not publicly listed</span>
          <span>Planning prompts only. No legal terms are enabled.</span>
        </div>
      </div>}

      <section className="bg-slate-50">
        <div className="mx-auto grid w-[calc(100vw-6rem)] max-w-[300px] grid-cols-1 items-center gap-10 py-12 sm:w-full sm:max-w-6xl sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:py-20">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="mb-7 flex flex-wrap items-center gap-x-2 text-xs font-medium text-slate-500">Home <span className="text-slate-300">/</span> Contract templates <span className="text-slate-300">/</span> {data.occupation.name}</nav>
            <p className="mb-3 text-sm font-semibold text-violet-700">A contract template built around real {data.occupation.name.toLowerCase()} projects</p>
            <h1 className="max-w-2xl text-3xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.5rem]">{data.page.h1}</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-slate-600">Customize a {data.occupation.name.toLowerCase()} contract around your services, deliverables, schedule, and client expectations.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href="#project-builder" className={buttonStyle}>Customize My Contract <span aria-hidden="true" className="ml-2">↓</span></a>
              <span className="text-xs text-slate-500">Choose your service and preview a tailored outline.</span>
            </div>
          </div>

          <div aria-label="Contract structure preview" className="relative mx-auto w-full min-w-0 max-w-xl lg:ml-auto">
            <div className="absolute -inset-4 -z-10 bg-violet-100/70 blur-2xl" />
            <article className="bg-white px-5 py-6 shadow-[0_24px_80px_-40px_rgba(15,23,42,.4)] ring-1 ring-slate-200 sm:px-8 sm:py-8">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400">Draft outline</p><h2 className="mt-2 text-xl font-bold">{data.occupation.name} service agreement</h2></div>
                <span className="shrink-0 border border-slate-200 px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-500">Preview</span>
              </div>
              <dl className="divide-y divide-slate-100 text-sm">
                <div className="py-4"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">1. Services</dt><dd className="mt-1.5 font-semibold text-slate-800">{service.name}</dd><dd className="mt-1 leading-5 text-slate-600">{service.summary}</dd></div>
                <div className="py-4"><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">2. Deliverables</dt><dd className="mt-1.5 leading-6 text-slate-700">{selectedDeliverables.length ? selectedDeliverables.slice(0, 3).map((item) => item.name).join(' · ') : 'Select project items to add them here.'}{selectedDeliverables.length > 3 ? ` · +${selectedDeliverables.length - 3} more` : ''}</dd></div>
                <div className="grid grid-cols-2 gap-4 py-4"><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">3. Timeline</dt><dd className="mt-1.5 text-slate-600">Set project dates</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">4. Review</dt><dd className="mt-1.5 text-slate-600">Confirm project details</dd></div></div>
              </dl>
              <p className="border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">Example structure only. Add and review your project details in the contract generator.</p>
            </article>
          </div>
        </div>
      </section>

      <section id="project-builder" aria-labelledby="service-heading" className="scroll-mt-6 border-b border-slate-100">
        <div className="mx-auto w-[calc(100vw-6rem)] max-w-[300px] py-12 sm:w-full sm:max-w-6xl sm:px-8 sm:py-16">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-700">Build your project outline</p>
            <h2 id="service-heading" className="mt-2 text-3xl font-bold tracking-tight">Choose the service you need</h2>
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-8 md:grid-cols-[minmax(12rem,.65fr)_minmax(0,1.35fr)] md:gap-10 lg:grid-cols-[minmax(14rem,.65fr)_minmax(0,1.35fr)] lg:gap-14">
            <nav aria-label={`${data.occupation.name} services`} className="flex flex-col border-y border-slate-200">
              {services.map((item, index) => <button type="button" key={item.id} aria-pressed={service.id === item.id} onClick={() => { setSelectedServiceId(item.id); setSelectedDeliverableIds([]); }} className={`${mutedButtonStyle} justify-start gap-3 border-b border-slate-100 text-left ${service.id === item.id ? 'bg-violet-50 text-violet-800' : 'text-slate-700 hover:bg-slate-50'}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center text-xs ${service.id === item.id ? 'bg-violet-700 text-white' : 'bg-slate-100 text-slate-500'}`}>{index + 1}</span><span className="leading-5">{item.name}</span></button>)}
            </nav>
            <div className="min-w-0">
              <div className="border-b border-slate-200 pb-5"><h3 className="text-xl font-bold">{service.name}</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{service.summary}</p></div>
              <fieldset className="mt-5">
                <legend className="text-sm font-bold">Select the deliverables for this project</legend>
                <p className="mt-1 text-xs leading-5 text-slate-500">Optional. Select the items that match your scope.</p>
                <div className="mt-3 grid gap-x-8 sm:grid-cols-2">
                  {service.deliverables.map((item) => {
                    const checked = selectedDeliverableIds.includes(item.id);
                    return <label key={item.id} className="flex min-w-0 cursor-pointer gap-3 border-b border-slate-100 py-3.5">
                      <input className="mt-0.5 h-4 w-4 shrink-0 accent-violet-700" type="checkbox" checked={checked} onChange={() => toggleDeliverable(item.id)} />
                      <span className="min-w-0"><span className="block text-sm font-semibold text-slate-800">{item.name}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{item.description}</span></span>
                    </label>;
                  })}
                </div>
              </fieldset>
              <div className="mt-6 flex flex-col items-start gap-2 sm:flex-row sm:items-center">
                <a href={generatorHref()} className={buttonStyle}>Customize My Contract <span aria-hidden="true" className="ml-2">→</span></a>
                <p className="text-xs leading-5 text-slate-500">Your choices prefill editable business details only.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto w-[calc(100vw-6rem)] max-w-[300px] py-12 sm:w-full sm:max-w-6xl sm:px-8 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-14">
            <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-700">Plan the details</p><h2 className="mt-2 text-3xl font-bold tracking-tight">Questions to settle before work starts</h2><p className="mt-3 max-w-sm text-sm leading-6 text-slate-600">Use these practical prompts to align expectations. They are planning suggestions, not legal conclusions.</p></div>
            <div className="divide-y divide-slate-200 border-y border-slate-200">{projectPrompts.map((item, index) => <article key={item.id} className="grid gap-2 py-5 sm:grid-cols-[minmax(10rem,.75fr)_minmax(0,1.25fr)] sm:gap-8"><div><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{item.context ? 'Potential snag' : 'Also discuss'}{item.context ? ` ${String(index + 1).padStart(2, '0')}` : ''}</p><h3 className="mt-1.5 text-sm font-bold">{item.heading}</h3>{item.context && <p className="mt-1.5 text-xs leading-5 text-slate-600">{item.context}</p>}</div><div><p className="text-xs font-semibold text-violet-800">{item.question}</p><p className="mt-1.5 text-sm leading-6 text-slate-600">{item.action}</p></div></article>)}</div>
          </div>
        </div>
      </section>

      <section className="border-t border-slate-100">
        <div className="mx-auto w-[calc(100vw-6rem)] max-w-[300px] py-12 sm:w-full sm:max-w-6xl sm:px-8 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-14">
            <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-700">{data.occupation.name} contract template guide</p><h2 className="mt-2 text-3xl font-bold tracking-tight">Start with the work you actually do</h2><p className="mt-3 text-sm leading-6 text-slate-600">{data.occupation.description.text}</p></div>
            <div className="divide-y divide-slate-100">{services.slice(0, 3).map((item) => <div key={item.id} className="py-4 first:pt-0 last:pb-0"><h3 className="text-sm font-semibold">{item.name}</h3><p className="mt-1 text-sm leading-6 text-slate-600">{item.summary}</p></div>)}</div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto w-[calc(100vw-6rem)] max-w-[300px] py-12 sm:w-full sm:max-w-6xl sm:px-8 sm:py-16">
          <div className="grid gap-8 lg:grid-cols-[.72fr_1.28fr] lg:gap-14">
            <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-700">FAQ</p><h2 className="mt-2 text-3xl font-bold tracking-tight">{data.occupation.name} contract questions</h2></div>
            <div className="divide-y divide-slate-200 border-y border-slate-200">{faqs.map((faq) => <details key={faq.q} className="group py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold marker:hidden">{faq.q}<span aria-hidden="true" className="shrink-0 text-lg text-violet-700 transition group-open:rotate-45">+</span></summary><p className="max-w-3xl pt-3 text-sm leading-6 text-slate-600">{faq.a}</p></details>)}</div>
          </div>
        </div>
      </section>

      <section className="bg-slate-950 text-white">
        <div className="mx-auto grid w-[calc(100vw-6rem)] max-w-[300px] gap-8 py-12 sm:w-full sm:max-w-6xl sm:px-8 sm:py-14 md:grid-cols-[1fr_auto] md:items-center">
          <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-300">Ready when you are</p><h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Turn your project outline into a contract draft</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Review the prefilled details, add the information that is specific to your project, and edit before generating.</p></div>
          <a href={generatorHref()} className="inline-flex min-h-12 items-center justify-center bg-violet-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-violet-300 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-slate-950">Customize My Contract <span aria-hidden="true" className="ml-2">→</span></a>
        </div>
      </section>

      <section aria-label="Related resources" className="border-b border-slate-100">
        <div className="mx-auto grid w-[calc(100vw-6rem)] max-w-[300px] gap-6 py-8 sm:w-full sm:max-w-6xl sm:grid-cols-2 sm:px-8 sm:py-10">
          <a href="/contracts" className="group border-b border-slate-200 py-3 hover:border-violet-500 sm:border-b-0"><span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Related templates</span><span className="mt-1 block text-sm font-semibold group-hover:text-violet-700">Browse contract templates <span aria-hidden="true">→</span></span></a>
          <a href={guideHref} className="group border-b border-slate-200 py-3 hover:border-violet-500 sm:border-b-0"><span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Guides</span><span className="mt-1 block text-sm font-semibold group-hover:text-violet-700">Read the {data.occupation.name.toLowerCase()} guide <span aria-hidden="true">→</span></span></a>
        </div>
      </section>

      <footer className="bg-slate-950 text-slate-300">
        <div className="mx-auto w-[calc(100vw-6rem)] max-w-[300px] space-y-3 py-6 text-xs leading-5 sm:w-full sm:max-w-6xl sm:px-8">
          <p>{PUBLIC_FOOTER_DISCLAIMER}</p>
          <p><span className="mr-2 font-semibold text-white">Sources:</span>{businessSources.map((source, index) => <span key={source.id}>{index > 0 && <span className="mx-2 text-slate-500">·</span>}<a className="underline decoration-slate-500 underline-offset-2 hover:text-white" href={source.url} target="_blank" rel="noreferrer">{source.title}</a></span>)}</p>
        </div>
      </footer>
    </main>
  );
}
