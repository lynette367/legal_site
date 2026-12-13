// app/guides/page.tsx
import Link from "next/link";
import type { Metadata } from "next";
import { professions } from "@/data/professions";

export const metadata: Metadata = {
  title: "California SB 988 Legal Guides & Contract Rules by Profession",
  description: "Industry-specific California SB 988 compliance guides for freelancers: $250 written-contract threshold, 30-day payment deadlines, and 2x late-payment damages for photographers, web developers, designers, and copywriters.",
  keywords: [
    "california sb 988 guide",
    "freelance worker protection act",
    "freelancer contract rules california",
    "sb 988 by profession",
    "freelancer late payment rights",
    "california freelance law guides",
  ],
  alternates: {
    canonical: 'https://indielegalterms.com/guides',
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "California SB 988 Legal Guides & Contract Rules by Profession | Indie Legal",
    description: "Industry-specific California SB 988 compliance guides for freelancers: written-contract rules, 30-day payment deadlines, and 2x late-payment damages.",
    url: 'https://indielegalterms.com/guides',
    siteName: 'Indie Legal',
    images: [{ url: '/og-image.png', width: 1200, height: 630 }],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "California SB 988 Legal Guides & Contract Rules by Profession | Indie Legal",
    description: "Industry-specific California SB 988 compliance guides for freelancers: written-contract rules, 30-day payment deadlines, and 2x late-payment damages.",
    images: ['/og-image.png'],
  },
};

export default function GuidesPage() {
  const currentUpdatedDate = "May 30, 2026";

  const guideItems = [
    { name: "California Small Claims Court: The SB 988 Sue & Enforcement Guide", url: "/guides/ca-contractor-small-claims" },
    ...professions.map((p) => ({ name: `California SB 988 Compliance Guide for ${p.name}`, url: `/guides/${p.slug}` })),
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://indielegalterms.com" },
        { "@type": "ListItem", position: 2, name: "Guides", item: "https://indielegalterms.com/guides" },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "California SB 988 Legal Guides by Profession",
      itemListElement: guideItems.map((g, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: g.name,
        url: `https://indielegalterms.com${g.url}`,
      })),
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* ══ HERO ══════════════════════════════════════════════════════════════ */}
      <section className="border-b border-gray-100 bg-bg-main">
        <div className="max-w-5xl mx-auto px-6 py-16 md:py-20">
          <nav className="flex items-center gap-2 text-xs text-gray-400 mb-6">
            <Link href="/" className="hover:text-primary-lavender transition-colors">Home</Link>
            <span>›</span>
            <span className="text-gray-500">Guides</span>
          </nav>
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-primary-lavender mb-4">
            California SB 988 · Updated {currentUpdatedDate}
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-text-primary leading-tight tracking-tight mb-5">
            Legal Guides by Profession
          </h1>
          <p className="text-lg text-gray-600 leading-relaxed max-w-2xl">
            Industry-specific compliance guides under California&apos;s Freelance Worker
            Protection Act — written-contract rules, 30-day payment deadlines, and
            double-damages enforcement for $250+ projects.
          </p>
        </div>
      </section>

      {/* ══ FEATURED ENFORCEMENT GUIDE ═════════════════════════════════════════ */}
      <section className="border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-6 py-12">
          <Link href="/guides/ca-contractor-small-claims" className="group block border-l-4 border-red-500 pl-6 py-1">
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-red-600 mb-2">
              Featured · Enforcement
            </span>
            <h2 className="text-xl md:text-2xl font-black text-text-primary group-hover:text-primary-lavender transition-colors leading-snug mb-2">
              California Small Claims Court: The SB 988 Sue &amp; Enforcement Guide
            </h2>
            <p className="text-sm text-gray-500 leading-relaxed max-w-2xl">
              Did a client ghost your invoice? Learn how to file Form SC-100, trigger statutory
              2x double damages penalties, and win your case in California small claims without an attorney.
            </p>
            <span className="mt-3 inline-block text-xs font-bold text-primary-lavender">Read the enforcement guide →</span>
          </Link>
        </div>
      </section>

      {/* ══ PROFESSION GUIDE LIST ══════════════════════════════════════════════ */}
      <section className="border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-6 py-14">
          <div className="border-l-4 border-primary-lavender pl-4 mb-8">
            <h2 className="text-xl font-black text-text-primary">SB 988 Guides by Profession</h2>
            <p className="text-sm text-gray-500 mt-1 leading-relaxed">
              California contract rules, payment rights, and a copy-paste statutory clause set for your field.
            </p>
          </div>
          <div className="divide-y divide-gray-100 border-y border-gray-100">
            {professions.map((p) => (
              <Link
                key={p.slug}
                href={`/guides/${p.slug}`}
                className="group flex items-start gap-4 py-5 transition-colors hover:bg-bg-main/60 sm:items-center sm:gap-6"
              >
                <span aria-hidden="true" className="mt-0.5 text-xl sm:mt-0">{p.icon}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-base font-bold text-text-primary group-hover:text-primary-lavender transition-colors">
                    {p.name}
                  </span>
                  <span className="mt-1 block text-sm text-gray-500 leading-relaxed">
                    {p.shortDesc} California SB 988 rules, the $250 written-contract threshold, and 2x late-payment damages.
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold text-primary-lavender">Read the guide →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ══ GENERAL TEMPLATES CROSS-LINK ═══════════════════════════════════════ */}
      <section className="border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-6 py-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
          <p className="text-sm text-gray-600 leading-relaxed flex-1">
            <span className="font-bold text-text-primary">Outside California?</span>{" "}
            Our state-agnostic contract templates cover photographer and web developer projects anywhere in the US.
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 shrink-0">
            <Link href="/contracts/photographer-contract-template" className="text-sm font-bold text-primary-lavender hover:text-primary-lavender-dark transition-colors">
              Photographer Template →
            </Link>
            <Link href="/contracts/web-developer-contract-template" className="text-sm font-bold text-primary-lavender hover:text-primary-lavender-dark transition-colors">
              Web Developer Template →
            </Link>
          </div>
        </div>
      </section>

      {/* ══ BOTTOM CTA ═════════════════════════════════════════════════════════ */}
      <section className="bg-bg-main">
        <div className="max-w-5xl mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl md:text-4xl font-black text-text-primary mb-4">
            Skip the manual drafting
          </h2>
          <p className="text-gray-500 text-base leading-relaxed max-w-md mx-auto mb-8">
            Use our live interactive system to generate a compliant contract or scan an overdue invoice in under 60 seconds.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Link
              href="/contracts/generator"
              className="inline-flex items-center gap-2 bg-primary-lavender hover:bg-primary-lavender-dark text-white font-bold px-8 py-4 transition-all hover:-translate-y-0.5"
            >
              Generate My Contract →
            </Link>
            <Link
              href="/tools/late-payment-calculator"
              className="inline-flex items-center border border-gray-300 hover:border-primary-lavender text-text-primary font-semibold px-8 py-4 transition-colors"
            >
              Late Penalty Scanner
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
