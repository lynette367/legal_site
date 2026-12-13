import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | IndieLegal",
  description:
    "Terms governing your use of IndieLegal's contract generation, document review, and legal information tools.",
  alternates: {
    canonical: "https://indielegalterms.com/terms",
  },
};

const sections = [
  {
    title: "1. About the Service",
    content: (
      <p>
        IndieLegal provides online tools and information for freelancers and businesses,
        including contract and document generation, document review, calculators, and
        educational content (together, the “Service”). These terms apply when you visit or use
        the Service.
      </p>
    ),
  },
  {
    title: "2. No Legal Advice",
    content: (
      <p>
        The Service provides general information and automated assistance; it is not a law firm
        and does not provide legal advice. Using the Service does not create an attorney-client
        relationship. Laws and circumstances differ, and generated materials may be incomplete
        or unsuitable for your situation. Review all output carefully and consult a licensed
        attorney before relying on it.
      </p>
    ),
  },
  {
    title: "3. Eligibility and Accounts",
    content: (
      <p>
        You must be at least 18 and able to enter a binding agreement to use the Service. You
        are responsible for keeping access to your account and email secure, and for activity
        carried out through your account. Provide accurate information and notify us through the
        available account channels if you believe your account has been accessed without
        permission.
      </p>
    ),
  },
  {
    title: "4. Your Content and Generated Materials",
    content: (
      <p>
        You remain responsible for the information and materials you submit, including making
        sure you have the right to use them. You are responsible for checking generated
        documents for accuracy, completeness, and suitability before sharing, signing, or using
        them. Do not submit information you are not authorized to share.
      </p>
    ),
  },
  {
    title: "5. Acceptable Use",
    content: (
      <p>
        Do not use the Service unlawfully, interfere with its operation or security, attempt to
        access another person’s account or data, or use automated means to disrupt or extract
        the Service. We may restrict access when reasonably necessary to protect users or the
        Service, or to address a violation of these terms.
      </p>
    ),
  },
  {
    title: "6. Payments",
    content: (
      <p>
        Some features may require payment. The price and applicable payment terms will be shown
        before you complete a purchase. Payments are handled by the payment provider presented
        at checkout and are also subject to that provider’s terms.
      </p>
    ),
  },
  {
    title: "7. Our Materials",
    content: (
      <p>
        The Service and its underlying design, software, and content are owned by IndieLegal or
        its licensors. You may use the Service for its intended purposes under these terms. You
        may not copy, sell, or redistribute the Service itself without permission. Your rights
        to documents you create using the Service are not limited by this section.
      </p>
    ),
  },
  {
    title: "8. Third-Party Services",
    content: (
      <p>
        The Service may rely on third-party providers or link to third-party websites. Those
        services are governed by their own terms and privacy practices, and we are not
        responsible for services that we do not operate.
      </p>
    ),
  },
  {
    title: "9. Availability and Disclaimer",
    content: (
      <p>
        We work to keep the Service available, but features may change or be interrupted. To the
        extent permitted by law, the Service is provided “as is” and “as available,” without
        warranties of any kind. We do not warrant that generated content is accurate, current,
        complete, or legally effective.
      </p>
    ),
  },
  {
    title: "10. Limitation of Liability",
    content: (
      <p>
        To the extent permitted by law, IndieLegal will not be liable for indirect, incidental,
        special, consequential, or punitive damages, or for loss of profits, data, or business
        opportunities arising from your use of the Service. Nothing in these terms limits
        liability that cannot legally be limited.
      </p>
    ),
  },
  {
    title: "11. Changes to These Terms",
    content: (
      <p>
        We may update these terms as the Service changes. We will post the updated version on
        this page and revise the date below. Your continued use of the Service after an update
        takes effect means you accept the revised terms.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <article>
      <header className="mb-10 border-b border-border-lavender pb-8">
        <Link href="/" className="mb-4 inline-block text-lg font-bold tracking-tight text-text-lavender">
          Indie Legal
        </Link>
        <h1 className="text-3xl font-bold text-text-primary sm:text-4xl">Terms of Service</h1>
        <p className="mt-3 text-sm text-text-primary/60">Last updated: December 10, 2026</p>
      </header>

      <div className="space-y-8 text-sm leading-7 text-text-primary/80">
        {sections.map(({ title, content }) => (
          <section key={title}>
            <h2 className="mb-2 text-lg font-semibold text-text-primary">{title}</h2>
            {content}
          </section>
        ))}
      </div>
    </article>
  );
}
