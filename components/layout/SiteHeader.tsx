"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession, signOut } from "next-auth/react";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/contracts/generator", label: "Contract Generator" },
  { href: "/tools/freelancer-contract-review", label: "Contract Review" },
  { href: "/tools/late-payment-calculator", label: "Late Fee Calculator" },
  { href: "/tools/demand-letter-generator", label: "Demand Letter Generator" },
  { href: "/pricing", label: "Pricing" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const { data: session } = useSession();
  const isLoggedIn = !!session;

  const linkClasses = (item: { href: string; highlight?: boolean }) => {
    const isActive = pathname === item.href;
    if (item.highlight) {
      return `whitespace-nowrap rounded-full px-3 py-2 text-sm font-bold transition-all bg-primary-lavender text-white hover:bg-primary-lavender-dark shadow-md hover:scale-105`;
    }
    return `whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition-colors ${isActive
      ? "bg-primary-lavender/20 text-text-lavender"
      : "text-text-primary hover:bg-primary-lavender/15"
      }`;
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border-lavender/70 bg-bg-main/80 backdrop-blur-lg">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex flex-col leading-tight">
          <span className="text-xl font-bold text-text-lavender uppercase tracking-tight">Indie</span>
          <span className="text-[10px] font-bold text-text-lavender/60 uppercase tracking-[0.2em]">CONTRACT & COMPLIANCE AI</span>
        </Link>
        <nav className="hidden items-center gap-1 xl:flex">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className={linkClasses(link)}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden shrink-0 items-center gap-3 xl:flex">
          <Link
            href={isLoggedIn ? "/dashboard" : "/login"}
            className="whitespace-nowrap rounded-full border border-border-lavender bg-white/80 px-4 py-2 text-sm font-medium text-text-primary transition hover:border-primary-lavender hover:bg-white"
          >
            {isLoggedIn ? "Dashboard" : "Log in"}
          </Link>
          {isLoggedIn && (
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100 hover:border-red-300"
            >
              Sign out
            </button>
          )}
        </div>
        <button
          className="rounded-full border border-border-lavender p-2 text-text-primary xl:hidden"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label="Toggle navigation"
        >
          <span className="block h-0.5 w-5 bg-text-primary" />
          <span className="mt-1 block h-0.5 w-5 bg-text-primary" />
          <span className="mt-1 block h-0.5 w-5 bg-text-primary" />
        </button>
      </div>
      {isOpen && (
        <div className="flex flex-col gap-2 border-t border-border-lavender/50 px-6 py-4 xl:hidden">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setIsOpen(false)} className={linkClasses(link)}>
              {link.label}
            </Link>
          ))}
          <div className="flex gap-3">
            <Link
              href={isLoggedIn ? "/dashboard" : "/login"}
              onClick={() => setIsOpen(false)}
              className="flex-1 rounded-full border border-border-lavender bg-white/80 px-4 py-2 text-center text-sm font-medium text-text-primary"
            >
              {isLoggedIn ? "Dashboard" : "Log in"}
            </Link>
            {isLoggedIn && (
              <button
                onClick={() => {
                  setIsOpen(false);
                  signOut({ callbackUrl: "/" });
                }}
                className="flex-1 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-medium text-red-600"
              >
                Sign out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
