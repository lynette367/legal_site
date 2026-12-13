import { createHash } from 'node:crypto';

import type { PrismaClient } from '@prisma/client';

import { LEGAL_CANDIDATES } from './legalKnowledgeSeed';
import { seedLegalKnowledgeCandidates } from './legalKnowledgeSeed';

const ALLOWED_HOSTS = new Set(['uscode.house.gov']);
const MAX_SOURCE_BYTES = 2_000_000;
const SOURCE_PARSER_VERSION = 'uscode-html-text-v1';

export class OfficialSourceError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'OfficialSourceError';
    this.code = code;
  }
}

export type OfficialSourceSnapshot = {
  normalizedText: string;
  contentHash: string;
  externalVersion: string | null;
  retrievedAt: Date;
};

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&sect;|&#167;/gi, '§')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/&rsquo;|&#8217;/gi, '’')
    .replace(/&lsquo;|&#8216;/gi, '‘')
    .replace(/&rdquo;|&#8221;/gi, '”')
    .replace(/&ldquo;|&#8220;/gi, '“')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_match, decimal: string) => safeCodePoint(Number(decimal)))
    .replace(/&#x([\da-f]+);/gi, (_match, hex: string) => safeCodePoint(parseInt(hex, 16)));
}

function safeCodePoint(value: number): string {
  return Number.isInteger(value) && value >= 0 && value <= 0x10ffff
    ? String.fromCodePoint(value)
    : '\uFFFD';
}

export function officialHtmlToText(html: string): string {
  return decodeEntities(html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/(?:p|div|section|article|h[1-6]|li|tr|br)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[\t\f\v ]+/g, ' ')
    .replace(/ *\n+ */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function validateOfficialUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new OfficialSourceError('Source URL is invalid.', 'invalid_url');
  }
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password || url.port) {
    throw new OfficialSourceError('Source host is not on the legal-source allowlist.', 'host_not_allowed');
  }
  if (!url.pathname.startsWith('/us/usc/')) {
    throw new OfficialSourceError('Source path is not on the approved U.S. Code path.', 'path_not_allowed');
  }
  return url;
}

export async function fetchOfficialSourceSnapshot(canonicalUrl: string): Promise<OfficialSourceSnapshot> {
  const url = validateOfficialUrl(canonicalUrl);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: { accept: 'text/html, text/plain;q=0.9' },
    });
  } catch {
    throw new OfficialSourceError('Official source could not be fetched.', 'fetch_failed');
  }
  if (!response.ok) throw new OfficialSourceError(`Official source returned HTTP ${response.status}.`, 'http_error');
  if (!/^text\/(html|plain)(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '')) {
    throw new OfficialSourceError('Official source did not return HTML or plain text.', 'unsupported_content_type');
  }
  const contentLength = Number(response.headers.get('content-length') ?? 0);
  if (contentLength > MAX_SOURCE_BYTES) throw new OfficialSourceError('Official source exceeds the ingestion size limit.', 'source_too_large');

  const reader = response.body?.getReader();
  if (!reader) throw new OfficialSourceError('Official source returned an empty body.', 'empty_source');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_SOURCE_BYTES) {
      await reader.cancel();
      throw new OfficialSourceError('Official source exceeds the ingestion size limit.', 'source_too_large');
    }
    chunks.push(value);
  }
  const body = new TextDecoder().decode(Buffer.concat(chunks));
  const normalizedText = officialHtmlToText(body);
  if (normalizedText.length < 100) throw new OfficialSourceError('Official source contained too little readable text.', 'empty_source');
  return {
    normalizedText,
    contentHash: createHash('sha256').update(normalizedText).digest('hex'),
    externalVersion: response.headers.get('etag') ?? response.headers.get('last-modified'),
    retrievedAt: new Date(),
  };
}

/** Returns only the requested section in memory; source text is never persisted. */
export function extractOfficialSection(text: string, citation: string): string {
  const section = citation.match(/§\s*(\d+[a-z]?)/i)?.[1];
  if (!section) throw new OfficialSourceError('Citation does not contain a section locator.', 'section_not_found');
  const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp(`(?:§|sec(?:tion)?\\.?)\\s*${escaped}(?![\\da-z])`, 'i');
  const lines = text.split('\n');
  const lineIndex = lines.findIndex((line) => heading.test(line));
  if (lineIndex < 0) {
    const match = heading.exec(text);
    if (!match || match.index < 0) throw new OfficialSourceError(`Section ${section} was not found in the official source.`, 'section_not_found');
    const start = match.index;
    const remainder = text.slice(start);
    const next = remainder.slice(120).match(/(?:§|sec(?:tion)?\.?)\s*\d+[a-z]?/i);
    return (next ? remainder.slice(0, 120 + next.index!) : remainder).slice(0, 10_000).trim();
  }
  const nextSection = /(?:§|sec(?:tion)?\.?)\s*(\d+[a-z]?)(?![\da-z])/i;
  const sectionNumber = Number(section.replace(/[a-z]$/i, ''));
  let end = lines.length;
  for (let i = lineIndex + 1; i < lines.length; i += 1) {
    const next = nextSection.exec(lines[i]);
    if (next && Number(next[1].replace(/[a-z]$/i, '')) !== sectionNumber) {
      end = i;
      break;
    }
  }
  const result = lines.slice(lineIndex, end).join('\n').slice(0, 10_000).trim();
  if (result.length < 40) throw new OfficialSourceError(`Section ${section} was too short to use.`, 'section_too_short');
  return result;
}

export async function verifyKnownOfficialSources(db: PrismaClient, requestedKeys?: string[]) {
  const selected = requestedKeys?.length
    ? LEGAL_CANDIDATES.filter((candidate) => requestedKeys.includes(candidate.sourceKey))
    : [...LEGAL_CANDIDATES];
  if (selected.length === 0 || selected.length !== (requestedKeys?.length ?? selected.length)) {
    throw new OfficialSourceError('Only previously researched legal sources can be verified.', 'source_not_registered');
  }

  await seedLegalKnowledgeCandidates(db);
  const results = [];
  for (const candidate of selected) {
    const source = await db.pseoSource.findUniqueOrThrow({ where: { sourceKey: candidate.sourceKey } });
    if (source.domain !== 'legal') throw new OfficialSourceError('Source is not registered as legal research.', 'wrong_domain');
    const snapshot = await fetchOfficialSourceSnapshot(source.canonicalUrl);
    const requestFingerprint = `official-source-v1:${snapshot.contentHash}`;
    const version = await db.$transaction(async (tx) => {
      await tx.pseoSourceVersion.updateMany({
        where: { sourceId: source.id, status: 'current', contentHash: { not: snapshot.contentHash } },
        data: { status: 'superseded' },
      });
      const sourceVersion = await tx.pseoSourceVersion.upsert({
        where: { sourceId_contentHash: { sourceId: source.id, contentHash: snapshot.contentHash } },
        create: {
          sourceId: source.id,
          externalVersion: snapshot.externalVersion,
          retrievedAt: snapshot.retrievedAt,
          contentHash: snapshot.contentHash,
          locatorScheme: 'uscode-section-heading',
          parserVersion: SOURCE_PARSER_VERSION,
          status: 'current',
        },
        update: { status: 'current', externalVersion: snapshot.externalVersion },
      });
      await tx.pseoSource.update({
        where: { id: source.id },
        data: { checkedAt: snapshot.retrievedAt, accessMethod: 'official_https_hash_only', status: 'active' },
      });
      const rule = await tx.legalRule.upsert({
        where: { ruleKey_sourceVersionId: { ruleKey: candidate.ruleKey, sourceVersionId: sourceVersion.id } },
        create: {
          ruleKey: candidate.ruleKey,
          jurisdiction: 'US',
          citation: candidate.citation,
          ruleType: 'copyright_candidate',
          ruleSummary: candidate.summary,
          sourceVersionId: sourceVersion.id,
          status: 'candidate',
        },
        update: {},
      });
      await tx.legalEvidence.upsert({
        where: {
          legalRuleId_sourceVersionId_locator_evidenceRole: {
            legalRuleId: rule.id,
            sourceVersionId: sourceVersion.id,
            locator: candidate.locator,
            evidenceRole: 'official_source_locator',
          },
        },
        create: {
          legalRuleId: rule.id,
          sourceVersionId: sourceVersion.id,
          locator: candidate.locator,
          evidenceSummary: 'Official source fetched and hash-versioned. The locator and legal effect still require human review.',
          evidenceRole: 'official_source_locator',
        },
        update: {},
      });
      await tx.pseoIngestRun.upsert({
        where: { sourceId_requestFingerprint: { sourceId: source.id, requestFingerprint } },
        create: {
          sourceId: source.id,
          sourceVersionId: sourceVersion.id,
          runType: 'official_source_verification',
          requestFingerprint,
          finishedAt: snapshot.retrievedAt,
          status: 'completed',
          recordsSeen: 1,
          recordsAccepted: 1,
        },
        update: { sourceVersionId: sourceVersion.id, finishedAt: snapshot.retrievedAt, status: 'completed', recordsSeen: 1, recordsAccepted: 1, recordsRejected: 0 },
      });
      return sourceVersion;
    });
    results.push({
      sourceKey: candidate.sourceKey,
      sourceVersionId: version.id,
      contentHash: version.contentHash,
      retrievedAt: version.retrievedAt,
      technicalVerification: 'fetched_hash_recorded',
      legalApproval: 'pending',
    });
  }
  return results;
}

export async function loadCurrentOfficialSection(
  db: PrismaClient,
  sourceVersionId: string,
  citation: string,
): Promise<{ sourceVersionId: string; canonicalUrl: string; locator: string; text: string }> {
  const version = await db.pseoSourceVersion.findUnique({
    where: { id: sourceVersionId },
    include: { source: true },
  });
  if (!version || version.status !== 'current' || version.source.domain !== 'legal' || version.source.status !== 'active') {
    throw new OfficialSourceError('Legal source version is no longer current.', 'source_version_stale');
  }
  const snapshot = await fetchOfficialSourceSnapshot(version.source.canonicalUrl);
  if (snapshot.contentHash !== version.contentHash) {
    throw new OfficialSourceError('Official source changed after ingestion; re-verify and rerun review.', 'source_content_changed');
  }
  return {
    sourceVersionId: version.id,
    canonicalUrl: version.source.canonicalUrl,
    locator: citation,
    text: extractOfficialSection(snapshot.normalizedText, citation),
  };
}
