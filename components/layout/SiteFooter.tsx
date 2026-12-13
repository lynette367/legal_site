import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-border-lavender/70 bg-white/70 text-sm text-text-primary">
      <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-col leading-tight text-center md:text-left">
          <span className="text-base font-bold text-text-lavender uppercase tracking-tight">Indie</span>
          <span className="text-[9px] font-bold text-text-lavender/60 uppercase tracking-[0.2em] mt-0.5">CONTRACT & COMPLIANCE AI</span>
        </div>
        <div className="flex flex-wrap justify-center gap-6 text-xs font-semibold text-text-primary/80">
          <Link href="/" className="hover:text-primary-lavender transition-colors">Home</Link>
          <Link href="/contracts" className="hover:text-primary-lavender transition-colors">Freelance Legal Guide Index</Link>
          <Link href="/contracts/generator" className="hover:text-primary-lavender transition-colors">Contract Generator</Link>
          <Link href="/tools/freelancer-contract-review" className="hover:text-primary-lavender transition-colors">Contract Review</Link>
          <Link href="/tools/late-payment-calculator" className="hover:text-primary-lavender transition-colors">Penalty Calculator</Link>
          <Link href="/tools/irs-20-point-checklist" className="hover:text-primary-lavender transition-colors">Worker Classification Quiz</Link>
          <Link href="/compliance" className="hover:text-primary-lavender transition-colors">Contractor Laws by State</Link>
          <Link href="/#states" className="hover:text-primary-lavender transition-colors">States</Link>
          <Link href="/guides" className="hover:text-primary-lavender transition-colors">All Guides</Link>
          <Link href="/pricing" className="hover:text-primary-lavender transition-colors">Pricing</Link>
          <Link href="/terms" className="hover:text-primary-lavender transition-colors">Terms of Service</Link>
          <Link href="/privacy-policy" className="hover:text-primary-lavender transition-colors">Privacy Policy</Link>
        </div>
      </div>
      <div className="border-t border-border-lavender/50 bg-bg-main/80 px-6 py-6 text-center text-xs text-text-primary/70">
        <p>© {new Date().getFullYear()} Indie Legal Assistant</p>
        <p className="mt-3 font-semibold text-text-primary max-w-2xl mx-auto">
          This site is an AI legal support tool and does not provide legal advice. Content is drawn from the public sources cited on each page and screened by automated AI review, not by a lawyer. Use your own judgment and consult a licensed attorney when needed.
        </p>
      </div>
    </footer>
  );
}
