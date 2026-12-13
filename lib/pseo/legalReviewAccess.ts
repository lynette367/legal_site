import { getServerSession } from 'next-auth';

import { authOptions } from '@/lib/auth';

export type LegalReviewerAccess =
  | { ok: true; email: string }
  | { ok: false; status: 401 | 403 | 503; error: string };

export function configuredLegalReviewers(): string[] {
  return [...new Set((process.env.LEGAL_REVIEWER_EMAILS ?? '')
    .split(/[;,\s]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean))];
}

export function configuredPseoPublishers(): string[] {
  return [...new Set((process.env.PSEO_PUBLISHER_EMAILS ?? '')
    .split(/[;,\s]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean))];
}

/** Publication operators can run the AI gate; this allowlist does not attest legal expertise. */
export async function requirePseoPublisher(): Promise<LegalReviewerAccess> {
  const allowlist = configuredPseoPublishers();
  if (allowlist.length === 0) return { ok: false, status: 503, error: 'pSEO publisher access is not configured.' };
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return { ok: false, status: 401, error: 'Sign in is required.' };
  if (!allowlist.includes(email)) return { ok: false, status: 403, error: 'pSEO publisher access is required.' };
  return { ok: true, email };
}

/** Fail closed. Only operators may add verified counsel addresses to the server env. */
export async function requireLegalReviewer(): Promise<LegalReviewerAccess> {
  const allowlist = configuredLegalReviewers();
  if (allowlist.length === 0) {
    return { ok: false, status: 503, error: 'Legal reviewer access is not configured.' };
  }

  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return { ok: false, status: 401, error: 'Sign in is required.' };
  if (!allowlist.includes(email)) return { ok: false, status: 403, error: 'Legal reviewer access is required.' };
  return { ok: true, email };
}
