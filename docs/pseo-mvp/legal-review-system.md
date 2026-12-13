# Legal Review System (AI-automated, MVP)

This workflow reuses the 12 existing pSEO/legal tables. Publication approval is performed by the
automated AI legal review pipeline; attorney approval is no longer a mandatory publication
condition. AI approval is always recorded as automated screening (`attorneyReview: not_performed`)
and must never be presented as lawyer review.

## Workflow

1. An authenticated pSEO operator verifies one of the already researched official source keys. The verifier accepts HTTPS only from `uscode.house.gov` and its `/us/usc/` path, fetches at most 2 MB, records the normalized-text SHA-256/version metadata and exact legal locator, and never stores the source body or a quoted statute. Candidate rules remain `candidate`.
2. A page content release is snapshotted with its payload hash. Deterministic scanning extracts possible legal claims, matches exact citations only to current candidate/approved rules, writes claim dependencies and records the content hash, legal-KB revision and review engine version. Unmatched claims block.
3. The operator runs the AI legal screen (`POST /api/admin/legal/reviews/:reviewId/analyze`). DeepSeek reviews the full rendered page plus every detected claim against the transient allowlisted official-source sections. The analysis is fingerprint-cached (content hash + legal-KB revision + prompt version + model + source versions) and persisted as the decision record.
4. The finalize step is fail closed: the release becomes `ai_approved` only when the deterministic scan is clean (`no_claims`/`needs_ai_review`), the AI page screening is `pass`, no unexpected legal claims were found, and every claim resolves low-risk with source backing. Anything unsupported, untracked, uncertain, or stale becomes `blocked` and the content must be corrected, removed, or re-reviewed before it can publish.
5. When the decision is `ai_approved`, the publication gate runs immediately: it rechecks the rendered-content hash and legal-KB revision, requires the stored `aiDecision` (`status: ai_approved`, `attorneyReview: not_performed`) and a passing `aiAnalysis`, and re-fetches every official source dependency before setting the release to `published`. Stale content or legal knowledge marks the release `review_stale` and closes the gate.
6. The public occupation routes render only when `getAiPublishedOccupation` re-evaluates the same gate against current code and legal knowledge; otherwise they return 404 with `noindex` metadata.

## Internal endpoints

- `GET /api/admin/legal/knowledge`
- `POST /api/admin/legal/knowledge/verify` with `{ "sourceKeys": ["uscode-title17-section201"] }`
- `POST /api/admin/legal/knowledge/rules/:ruleId/approve` with notes, explicit `effectiveFrom` / `effectiveTo` (ISO date or `null`), citation, jurisdiction and all five attestations (optional counsel-only path; not required for publication)
- `POST /api/admin/legal/reviews` with `{ pageKey, slug, payload, renderedText }`
- `GET /api/admin/legal/reviews/:reviewId`
- `POST /api/admin/legal/reviews/:reviewId/analyze` (runs the AI screen and, on pass, publishes)
- `POST /api/admin/legal/reviews/:reviewId/approve` (optional legacy counsel path; not required)
- `POST /api/admin/legal/releases/:releaseId/publish` with exact `renderedText`

The publication pipeline endpoints (reviews create/read, knowledge read/verify, analyze, publish)
require a NextAuth session whose email is in the server-only `PSEO_PUBLISHER_EMAILS` allowlist.
They return 503 when the list is not configured, 401 without a signed-in email, and 403 for other
accounts. This allowlist attests no legal expertise. The optional counsel endpoints
(`rules/:ruleId/approve`, `reviews/:reviewId/approve`) still require the separate server-only
`LEGAL_REVIEWER_EMAILS` allowlist. Do not put either allowlist in `NEXT_PUBLIC_*` variables.

`scripts/pseo-ai-publish.mjs` runs the same pipeline directly (deterministic review → AI screen →
publication gate) for the two occupation packages without the HTTP session layer:

```bash
npx dotenv -e .env.local -- node scripts/pseo-ai-publish.mjs
```

## Current limits / operator checklist

- The current verified-source candidates are the two previously researched federal copyright references only. No state rules were added or researched. Both published occupation pages currently contain no detected legal claims.
- AI screening uses the existing DeepSeek integration. It sends page claims plus transient official-source sections; source text is not persisted. Existing contract-generation/review prompts are unchanged.
- `published` is a gated content-release state. The public routes consume it only through the fail-closed `getAiPublishedOccupation` gate.
- `no_claims` means only that the configured deterministic triggers found nothing; the AI full-page screen and the publication gate still run before release.
- AI approval is automated screening, not attorney review, legal advice, or a guarantee of legal correctness. Every page footer shows the cited public sources and a not-legal-advice disclaimer.
