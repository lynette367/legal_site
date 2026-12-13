# pSEO Legal MVP — implementation checkpoint

Updated: 2026-12-10

## Scope delivered

- Added the shared pSEO/legal review models to `prisma/schema.prisma`; existing application models are unchanged.
- Added deterministic, versioned legal-claim scanning and an idempotent page-release review service. It uses SHA-256 content/KB fingerprints, caches by release + rendered content hash + approved KB revision + scanner version, records rule/source-version dependencies, and fails closed on unmatched legal claims or stale review inputs.
- Added an idempotent seed function for the two already-researched U.S. Code candidates (§ 201 and § 204). It stores only compact summaries and source metadata, leaves rules at `candidate`, and never promotes them into page/contract output.
- At the initial implementation checkpoint, no AI call, paid service, page implementation, route/URL change, sitemap change, migration, or deployment was performed. A later read-only Supabase audit and disposable local PostgreSQL migration tests are recorded below.
- Verification: `prisma validate` passed; `prisma generate` passed; `node --test lib/__tests__/pseoLegalReview.test.ts` passed (6/6); `npx tsc --noEmit` passed. Node emits its existing typeless-package ESM warning when running the TS test directly.

## Shared pSEO page redesign — 2026-12-13

- Reworked the single `OccupationContractTemplate` used by both Photographer and Web Developer draft pages. The responsive SaaS-style layout now leads with a clear project-outline preview and CTA, provides compact service selection and optional deliverable checkboxes, and presents project risks, client discussion prompts, FAQs and public source links in a lighter reading layout.
- Removed internal Evidence IDs, claim classifications, research timestamps and database review details from rendered page content. Public source links remain. Existing legal-item filtering (`getPageServices`) remains in the shared data path; no legal text or legal-only topics are added to the page or generator.
- Kept generator integration limited to user-selected occupation, service and deliverable names. Existing draft route metadata, URL paths, sitemap, database schema, publication gate and legal review records were not changed.
- Validation: `npx tsc --noEmit` and `npm run build` pass. The optimized build retains both draft routes. Headless Chrome previews were opened locally at phone, tablet and desktop sizes; the narrow layout was adjusted to account for the app shell's existing content padding. Photographer and Web Developer show their own service and deliverable content through this same template.
- The locally running preview is available at `http://127.0.0.1:3100/contracts/photographer-contract-template` and `http://127.0.0.1:3100/contracts/web-developer-contract-template`. Draft/noindex metadata remains in place. No deployment, sitemap edit, database write, legal review state change, or generator code change was made.
- Build output includes the repository's existing Browserslist database-age notice.

## Shared pSEO page conversion and responsive update — 2026-12-13

- Replaced the horizontal service scroller with a vertical service menu and a service-specific detail panel. Deliverable choices update both the panel CTA and a document-style contract outline. The same component and matching logic serve both occupations.
- Tightened the Hero copy around the “Contract Template” query intent and renamed the primary CTA to “Customize My Contract.” Added a static, occupation-sourced section, deterministic risk/topic pairing into question-and-action rows, additional project FAQs, a final generator CTA, contract-template index link, occupation Guide link, and compact public-source citations.
- Retained `getPageServices` legal-only filtering and the existing generator query contract (profession, service, selected deliverables). No legal text or legal-only data is exposed. Existing route metadata remains draft/noindex and routes remain absent from Sitemap.
- Updated the shared site header so navigation labels do not wrap; desktop navigation now appears at the `xl` breakpoint, with the existing compact menu used below it.
- Validation: `npx tsc --noEmit` and `npm run build` passed. Local Chrome previews were opened for both occupations at phone, tablet, and desktop sizes. The preview remains available at `http://127.0.0.1:3100/contracts/photographer-contract-template` and `http://127.0.0.1:3100/contracts/web-developer-contract-template`. The known Browserslist database-age notice remains.
- No Supabase, legal-review state, generator source, existing route, Sitemap, or deployment changes were made.

## Production release acceptance — blocked pending counsel approval and deploy access — 2026-12-13

### Read-only gate and routing audit

- Queried only the two pSEO release rows and their latest review metadata in a read-only transaction. Photographer v2 and Web Developer v1 are both `draft`; their latest deterministic review is `no_claims`, with `reviewedAt` / `reviewedBy` unset. No page has an approved legal-review record. The current database release is also a prior content version relative to the latest shared-template copy.
- `LEGAL_REVIEWER_EMAILS` is not configured in the local deployment environment. The approval API requires an allowlisted reviewer and counsel notes; the publication gate requires both an approved release and an approved review matching current content and legal-KB hashes. A `no_claims` scan does not satisfy legal approval.
- The public occupation routes still explicitly set `noindex,nofollow,nocache`, and the shared preview banner says the pages are not publicly listed. Both remain out of Sitemap. These controls were intentionally left in place.
- Existing `/guides/photographers` and `/guides/web-developers` are retained. The existing California/city combination pages and their redirects carry geographic or payment/legal intent that is not demonstrably identical to the new general occupation-template pages; no additional redirect mapping was justified from the current evidence.
- No self-canonical was added and no internal-link or Sitemap changes were made because the release did not pass the legal publication gate.

### Deployment access and disposition

- The working tree has no `.vercel` project link and `vercel whoami` returned no authenticated account identity. No production deployment was attempted.
- `npx tsc --noEmit` and `npm run build` passed before this release audit. No production database writes, migration, URL changes, redirects, Sitemap edits, login/payment probes, or deployment were performed.
- **Remaining required actions:** an authorized licensed attorney must be configured in the reviewer allowlist and approve the exact current page content through the existing review workflow; the rendered-content/hash dependency must be aligned with the latest template copy before that approval. Then link/authenticate the intended Vercel project, perform release verification, add self-canonicals and Sitemap entries, remove the preview banner/noindex, and ship only after a clean production dry-run/build review. Verify the specific redirect list against search intent at that time.

## AI legal review replaces mandatory counsel approval; occupation pages published — 2026-12-13

### Mechanism change

- Attorney approval is no longer a mandatory publication condition. The publication pipeline is: deterministic claim scan → DeepSeek full-page AI legal screen → fail-closed publication gate. The Supabase legal database, official-source verification, legal-KB versioning, content hashing and the publication gate are unchanged.
- The operator-facing pipeline endpoints (review create/read, knowledge read/verify, analyze, publish) now require the server-only `PSEO_PUBLISHER_EMAILS` allowlist, which attests no legal expertise. The counsel-only endpoints (`rules/:ruleId/approve`, `reviews/:reviewId/approve`) remain available under `LEGAL_REVIEWER_EMAILS` as an optional path.
- AI decisions are persisted as `aiDecision: { status, attorneyReview: 'not_performed', ... }`; the publication gate rejects any record missing that decision or mislabeled as attorney review. Unit tests cover the AI gate path and the mislabeling rejection (10/10 pass).
- The shared site footer now states that content is drawn from the public sources cited on each page and screened by automated AI review (not by a lawyer), alongside the existing not-legal-advice disclaimer. Each occupation page footer already lists its public sources and the disclaimer.

### Fixes found during the first AI review runs

- Rendered-text assembly iterated the `sources` object in insertion order; Postgres JSONB does not preserve key order, so the hash of a database round-tripped payload diverged from the locally computed review hash. Source entries are now sorted by id before hashing/rendering, making the review/publish hash stable across round trips.
- `finalizeAiPageReview` overwrote the review's deterministic status (`no_claims`/`needs_ai_review`) with the AI decision (`ai_approved`/`blocked`), so a re-run after prompt/content changes could never pass. The deterministic status is now read from the stored report (and per-claim `analysis.status`), keeping AI re-review idempotent.
- Interactive transactions in the AI finalize/publish path now use explicit `maxWait`/`timeout` (10s/30s) matching the review service; the Supabase pooler exceeded Prisma's 5s default.
- The AI screening prompt (now `legal-page-screen-v3`) defines what counts as a legal claim and explicitly excludes planning prompts, party-decision checklists, and not-legal-advice disclaimers. The v2 prompt over-blocked ordinary business planning sentences.

### Content disposition (auto-fix under the AI gate)

- The first AI screen blocked Photographer for legal-adjacent licensing wording it could not verify against official sources. The flagged items were reworded into neutral project-planning language in `docs/pseo-mvp/photographer.json` (service name/summary, image-use list, usage specification, usage-dimensions topic, intended-use risk); no legal conclusions were added. The re-run passed with zero unexpected legal claims.

### Publication result

- `scripts/pseo-ai-publish.mjs` (new, with `scripts/ts-hooks.mjs` for Node ESM alias/JSON resolution) ran the full pipeline against production Supabase: Photographer release v4 and Web Developer release v2 are `published`, reviews `ai_approved`, payload and rendered-content hashes match current code, and `attorneyReview` is recorded as `not_performed`. Earlier draft/blocked releases remain as immutable audit history.
- Both routes (`/contracts/photographer-contract-template`, `/contracts/web-developer-contract-template`) now render through `getAiPublishedOccupation` with `index,follow` metadata, self-canonicals, no preview banner, and remain in the Sitemap. Local production-build probes returned 200 with the expected title/canonical/robots/footer for both pages.
- `npx tsc --noEmit`, `npm run build`, and the pSEO unit tests (10/10) pass.

## Safety and current limits

- `no_claims` means only that the configured deterministic triggers found nothing; it is not legal clearance. The AI full-page screen and the publication gate still run before any release.
- Any detected legal assertion/citation must be AI-screened against current official sources. Exact-citation matching is a retrieval hint, not validation of wording or applicability. Content the AI cannot verify is corrected, removed, or blocked.
- The publication gate requires an `ai_approved` release and review whose content hash and legal KB revision still match, a passing AI screen, and an `aiDecision` explicitly recorded as automated screening (`attorneyReview: not_performed`). AI approval is never labeled as lawyer review.
- Source records retain official URLs and compact hashes/locators; no source document or full contract text is copied. Seeded rules remain candidates pending official-text recheck.
- The schema has not been applied to Supabase. Migration SQL generation/application is deferred until the existing remote schema/baseline and deployment window are explicitly approved.

## Files

- `prisma/schema.prisma`
- `lib/pseo/legalReview.ts`
- `lib/pseo/pageReviewService.ts`
- `lib/pseo/legalKnowledgeSeed.ts`
- `lib/__tests__/pseoLegalReview.test.ts`

## Next checkpoint

1. Establish and review the Supabase baseline before putting the pSEO migration into the deployable ledger.
2. Obtain legal review of candidate citations/summaries and define authenticated human-approval operations.
3. Apply the migration only after explicit production approval; profession pages remain out of scope until separately approved.

## Read-only Supabase audit and migration draft — 2026-12-10

### Audit method and findings

- Read-only catalog/aggregate queries ran through the configured transaction pooler inside `BEGIN READ ONLY` / `ROLLBACK`. The separately configured direct endpoint rejected its tenant/user, so no direct connection was used. No rows containing user details were selected.
- `postgres` database size: **12 MB**. At the Free-plan published 500 MB database-size quota, this is about **2.4%**. The instantaneous connection view showed 9 sessions against `max_connections=60`; this is a point-in-time sample, not a peak/concurrency report.
- Aggregate counts: `auth.users` has 1 row (not a monthly-active-user count); Storage has 0 objects / 0 object bytes. Egress, MAU billing-period totals, API request totals, and project billing tier are not exposed by the configured database connection; verify those in the Supabase dashboard before capacity decisions.
- Current Supabase pricing lists Free limits of 500 MB database, 50,000 MAU, 1 GB file storage, 5 GB egress + 5 GB cached egress, and unlimited API requests. These are plan limits, not additional measured usage. See [Supabase pricing](https://supabase.com/pricing) and [Compute and Disk](https://supabase.com/docs/guides/platform/compute-and-disk).
- Existing public tables: `Account`, `EmailSubscriber`, `FreeReviewUsage`, `Order`, `Session`, `User`, `VerificationToken`, and `contact_submissions`. None of the 12 migration target table names currently exists, so no name collision was found in `public`.
- **Updated `FreeReviewUsage` state:** Dashboard RLS is now enabled and there are no policies. A fresh read-only test saw one row as the server's `postgres` role and zero rows as `anon` and `authenticated`. The API route uses Prisma for aggregate counts and create/delete operations; the Prisma connection is table owner `postgres` with `BYPASSRLS`. Thus the minimum safe API policy is intentionally no browser/REST policy. The migration now preserves RLS and revokes `PUBLIC`, `anon`, `authenticated`, and `service_role` privileges while leaving owner access intact; the server quota path remains functional. No usage-record values were read.
- Existing public app tables have RLS enabled but no policies, except the anon-only insert policy on `contact_submissions`. Grants to API roles are broad; RLS blocks row access where enabled, but RLS does not constrain table-level `TRUNCATE`. The pSEO migration does not alter those tables; review privilege minimization separately.
- Other existing public app tables have RLS enabled but no policies, except the anon-only insert policy on `contact_submissions`. Grants to the API roles are broad; RLS blocks row access where enabled, but RLS does not constrain table-level `TRUNCATE`. This is pre-existing and unchanged by the draft; review privilege minimization separately.
- No `public._prisma_migrations` or `supabase_migrations.schema_migrations` table was found. The database contains only Supabase subsystem histories (`auth.schema_migrations`, `realtime.schema_migrations`, `storage.migrations`). The repository has no `supabase/migrations` or tracked `prisma/migrations`; `prisma/migrations` is gitignored. Therefore the app migration baseline/history is unresolved and must be established before choosing a deploy command.

### SQL draft and isolated checks

- `20261210_pseo_legal_mvp.draft.sql` contains the 12 new pSEO/legal tables generated from current Prisma models and hardens only `FreeReviewUsage` among existing tables. It aborts if the existing quota table is absent or a target name collides, enables RLS with no client policies, and revokes inherited access from `PUBLIC`, `anon`, `authenticated`, and `service_role`. The Supabase migration runner applies each migration atomically; the SQL intentionally contains no nested `BEGIN`/`COMMIT`. The owner-backed server Prisma connection retains access; its credential must never reach browser code.
- `20261210_pseo_legal_mvp.rollback.draft.sql` drops only the 12 pSEO tables in dependency order. It intentionally keeps `FreeReviewUsage` RLS and revoked API-role grants, because those secure the existing quota data while the server quota route continues using the table owner. Dropping pSEO tables is destructive and requires backup/approval.
- A disposable local PostgreSQL cluster tested the draft under simulated Supabase default grants and existing `User`, `Order`, auth and `FreeReviewUsage` tables: migration succeeded; all 12 pSEO tables had RLS enabled and zero policies; API-role grants were revoked; a separately granted web role saw zero legal rows and its insert was rejected; the server owner still performed quota-style count/create/delete operations; existing user/order/quota rows remained intact; rollback removed only pSEO tables and retained the quota security settings.
- A second isolated test verified that a target-name collision aborts before any partial changes and preserves the pre-existing relation/data. Both temporary clusters were stopped and removed. These tests do not substitute for a staging run against a schema snapshot from the actual project.
- A third isolated test injected a SQL error after the first table creation and executed the file as one migration transaction, matching the Supabase runner. All partial DDL and privilege changes rolled back; existing user/order/quota rows and pre-migration grants remained intact.
- No production migration, Supabase `db push`, deployment, or production data change was performed.

### Migration baseline and production runbook

- Use **Supabase CLI migrations as the sole deploy ledger**; do not mix `prisma migrate`/`db push` with `supabase_migrations`. The repository has no existing ledger, so bootstrap from current remote schema before adding the pSEO migration. Keep the pSEO candidate outside `supabase/migrations` until the baseline exists.
- Supabase CLI was prepared through the official npm package (`3.6.0`, cached for `npm exec`); no global/system install was made. No Docker-compatible runtime is installed. The configured transaction pooler works for inspection but is not suitable for `db pull`; the configured session/direct URL was rejected by the pooler. A valid direct or session connection may still be needed.
- Once authorized and CLI/Docker plus a valid session/direct connection are configured: `supabase init` (only if absent), `supabase login`, `supabase link --project-ref "$SUPABASE_PROJECT_REF"`, then `supabase db pull --remote`. On its prompt, recording the baseline is a remote migration-history write (no application DDL); approve it only after reviewing the generated snapshot. Commit that baseline and verify `supabase migration list --remote` shows it aligned. Do not use `prisma migrate` for this rollout because the database has no Prisma migration ledger and the repo ignores `prisma/migrations`.
- Create the next timestamped file with `supabase migration new pseo_legal_mvp`, replace its contents with the reviewed migration candidate in this directory, and verify the baseline is the only already-applied migration while pSEO is pending. Preview with `supabase db push --dry-run --remote`; the production apply command is `supabase db push --remote` after explicit approval.
- For rollback, do **not** use `supabase migration down` or mark the original migration reverted while its file remains pending. Create a new forward/compensating migration with `supabase migration new rollback_pseo_legal_mvp`, put the rollback SQL from this directory in it, preview with `supabase db push --dry-run --remote`, then apply with `supabase db push --remote`. This keeps the applied migration history coherent. Rollback drops the 12 pSEO tables but intentionally retains the `FreeReviewUsage` RLS/grant hardening.

### Baseline attempt status — 2026-12-10

- CLI checks confirmed `supabase` was absent initially; `npm exec --yes --package=supabase -- supabase --version` resolved `3.6.0`. Homebrew installation was stopped during its large Portable Ruby download; no Homebrew system changes were completed.
- The CLI can run with elevated filesystem access, but `supabase projects list` reports there is no existing Supabase CLI login/access token. No token was requested, printed, or copied. The repository also has no `supabase/` project config yet.
- A Docker-compatible runtime remains absent. Supabase `db pull`/remote migration comparison cannot be completed until a Docker-compatible runtime and CLI authentication are available. The user's configured database URL alone does not supply the CLI access token needed for remote project operations.
- The requested `supabase migration list --remote` and `supabase db push --dry-run --remote` were both attempted. Each stopped locally with `ProjectRefNotLinkedError` (`Cannot find project ref. Have you run supabase link?`); neither reached or modified the remote database.
- No remote schema pull or migration-history change occurred. No files were added to `supabase/migrations`: doing so before the remote baseline would put the pSEO migration ahead of its baseline and make the requested migration-list/dry-run result misleading. The reviewed up/rollback SQL remains in `docs/pseo-mvp/` pending baseline creation.
- Next action: authenticate the CLI locally (`supabase login`) without sharing the token, install/start Docker Desktop or another Docker-compatible runtime, then resume `db pull --remote`, inspect/record the schema-only baseline, place the pSEO migration after it, and run `migration list` plus `db push --dry-run --remote`. The user authorized the actual `db push --remote` on 2026-12-10, but it must wait until those prerequisites are met and the dry-run contains only the reviewed changes.

### Recheck after production-push authorization — 2026-12-10

- Rechecked the workspace before any write: no Supabase CLI login token, no Docker/Colima executable or working Docker daemon, and no `supabase/` project config/link. The npm-cached CLI is available by its local executable, but the remote commands remain unable to proceed.
- No baseline, formal migration files, migration history, remote schema, or application data changed in this turn. Production push authorization is recorded; execution is blocked solely on local CLI authentication and Docker-compatible runtime availability.

### Authenticated retry and Docker-free feasibility check — 2026-12-10

- The user completed Supabase CLI login. `projects list` succeeded, then `supabase init` created local `supabase/config.jsonc` and `supabase link` linked the production project. These are local CLI files/config only.
- `supabase migration list --remote` succeeded and returned an empty migration list; this confirms there is no current Supabase migration ledger entry to align against.
- `supabase db pull --remote` was attempted without auto-confirming any baseline. It stopped at “Creating shadow database” with `ImagePrepullError: docker: command not found (podman also not found)`. It did not create a baseline file or update remote migration history.
- A zero-user database would not remove this tool prerequisite: the CLI needs a local shadow Postgres instance to compute the schema diff. Supabase's current CLI docs explicitly state that `db pull` requires Docker Desktop or a running Docker daemon to start this shadow database: [CLI reference](https://supabase.com/docs/reference/cli/supabase-db-pull).
- Because no baseline or formal pSEO migration exists locally, `db push --dry-run --remote` would not validate the intended change set and has not been run in this retry. No remote schema/data/history was changed. The existing pSEO up/rollback SQL remains draft-only; actual production push remains authorized but gated on an accurate baseline, migration review, and successful dry-run.

### Native-client baseline attempt — 2026-12-11

- Tool check: Supabase CLI `3.6.0` is available from the npm cache; the CLI login and project link work. Existing `pg_dump` and `psql` are PostgreSQL `16.13`; no other `pg_dump` binary exists on this Mac. No Docker/Podman is installed.
- `pg_dump --schema-only --schema=public --no-owner --no-privileges` was run against the existing configured database connection, writing only to a temporary path and never printing the URI/password. It connected far enough to identify the remote server as PostgreSQL `17.11`, then PostgreSQL 16 `pg_dump` refused the newer server version. The temporary output was deleted; no data or schema dump was retained.
- Catalog-only queries through `psql` succeeded inside `BEGIN READ ONLY`/`ROLLBACK`. They read no app rows and inventoried 8 public tables (`Account`, `EmailSubscriber`, `FreeReviewUsage`, `Order`, `Session`, `User`, `VerificationToken`, `contact_submissions`), 24 indexes, RLS enabled on all 8, one policy (`contact_submissions` anon insert), and no public functions or triggers. The non-system schema inventory contains public plus Supabase-managed schemas (`auth`, `extensions`, `graphql`, `graphql_public`, `pgbouncer`, `realtime`, `storage`, `vault`); no additional application-owned schema was found. This agrees with the previously inspected application schema inventory and confirms no pSEO target-name collision, but it is not a full DDL baseline.
- `supabase migration list --remote` succeeded again and returned zero migration entries. No `migration repair` was run: a names-only catalog inventory is not enough to assert a DDL baseline is complete/equivalent, and the remote history must not receive an unverified version.
- A client-only Homebrew `libpq@17` installation was attempted because PG16 cannot dump PG17. Homebrew resolved a 7.8 MB client formula plus `icu4c@79`/`openssl@4` dependencies and certificate/Kerberos updates, but bottle downloads were progressing only a few MB over several minutes. The install was stopped before packages were poured; no PG17 client/server or dependency upgrade was installed. This is the lightest native-client route, but not currently viable within the available transfer rate.
- Static pSEO SQL review: exactly 12 tables are created and exactly those 12 are dropped by rollback; no data DML appears; the only existing-table alteration is enabling RLS on `FreeReviewUsage`; its existing server Prisma owner path is retained. All 12 pSEO tables plus `FreeReviewUsage` enable RLS and revoke `PUBLIC`, `anon`, `authenticated`, and `service_role` privileges. Repository code uses Prisma for quota count/create/delete and has no service-role client usage; consequently service-role access is intentionally absent and owner-backed server access remains. Rollback drops only the 12 pSEO tables and deliberately retains quota RLS/grant hardening.
- No official `db push --dry-run` was run because there is no baseline or formal local migration; an empty/missing migration ledger would not exercise the candidate SQL. No production schema, data, or migration history changed. No previously passing local integration tests were repeated.
- Remaining blocker: baseline generation still needs either (a) a compatible PostgreSQL 17 `pg_dump` client (client-only, not a server) plus review and an explicitly checked remote baseline registration, or (b) Docker/Podman for the official `supabase db pull` shadow-database workflow. After a baseline exists and is verified, create the pSEO migration in `supabase/migrations`, run `migration list` and a real dry-run, then apply only under the already recorded authorization if the plan matches the reviewed 12-table/FreeReviewUsage changes.

### PostgreSQL 17 schema baseline generated and verified — 2026-12-11

- The user installed `libpq@17`. Confirmed both supplied binaries are PostgreSQL `17.12`; the existing CLI login/link remains valid. No Docker/Podman or PostgreSQL server was installed or used.
- Generated [20261211_remote_public_schema.sql](baseline/20261211_remote_public_schema.sql) with `pg_dump --schema-only --schema=public --quote-all-identifiers`. It contains DDL only; no COPY/INSERT/sequence data statements, no connection URI, no DROP statements, and no Supabase-managed schema DDL. The dump retains owner/ACL output (no `--no-owner`/`--no-privileges` flags): 28 GRANT statements and 24 ALTER DEFAULT PRIVILEGES statements.
- Rechecked remote catalogs in read-only transactions with PostgreSQL 17 `psql` and compared exact object-name sets against the baseline: 8/8 tables, 24/24 indexes, 10/10 constraints, 8/8 RLS-enabled tables, 1/1 policy, 0/0 public functions, and 0/0 public triggers matched. A separate `information_schema.columns` comparison matched all 49 column names and ordinal positions across the 8 tables. The only app schema is `public`; remaining non-system schemas are Supabase-managed. No pSEO target tables exist.
- The file is stored under `docs/pseo-mvp/baseline/`, outside `supabase/migrations`, so it cannot be accidentally applied as a pending migration. The remote migration list is still empty. No `migration repair` was run because the user prohibited remote database/history changes; no `db push`, dry-run, or production schema change was run.
- pSEO up/rollback SQL remains the previously reviewed draft outside the active migration ledger. The remote baseline file is ready for review and later history registration when that remote-history write is authorized. The actual pSEO migration still requires a separate formal migration file and dry-run before any push.

### Production migration completed — 2026-12-11

- Added the verified baseline as `supabase/migrations/20261211100100_remote_public_schema.sql` (same SHA-256 as the reviewed baseline artifact) and the reviewed pSEO SQL as the separate `supabase/migrations/20261211100200_pseo_legal_mvp.sql`.
- Registered only baseline version `20261211100100` with `supabase migration repair --yes --status applied ... --remote`. The first attempt without `--yes` was rejected by the CLI's hosted-mutation confirmation gate and explicitly reported no change; the authorized retry succeeded. **The baseline SQL was never executed.**
- `supabase migration list --remote` now shows both versions aligned local/remote. `supabase db push --dry-run --remote` listed only `20261211100200_pseo_legal_mvp.sql`; it did not include the baseline. The reviewed SQL contains no `DROP` or data DML and its only existing-table alteration is `FreeReviewUsage` RLS/privilege hardening.
- After the dry-run, `supabase db push --yes --remote` succeeded and applied exactly one migration: `20261211100200_pseo_legal_mvp.sql`.
- Post-push, read-only catalog validation found 20 public tables total, including all 12 expected pSEO/legal tables. All 12 have RLS enabled and zero policies; `postgres` has SELECT access while `anon`, `authenticated`, and `service_role` have no SELECT access. `FreeReviewUsage` remains RLS-enabled with zero policies; those three API roles have no table access, while the `postgres` role has SELECT/INSERT/DELETE and BYPASSRLS.
- The original 8 public business tables remain present. Their 49 columns and order, 24 indexes, 10 constraints, RLS-enabled table set, and existing policy names match the approved baseline exactly. The actual Prisma `DATABASE_URL` role is `postgres`, with BYPASSRLS and the SELECT/INSERT/DELETE privileges used by the quota route. No user, order, payment, auth, or quota row was selected or modified; no application code or deployment was changed.
- The rollback remains outside active migrations as `docs/pseo-mvp/20261210_pseo_legal_mvp.rollback.draft.sql`; it drops only the 12 pSEO tables and intentionally does not restore the former `FreeReviewUsage` API-role grants. Do not apply it unless rollback is separately approved.
- Verification consisted of the successful CLI dry-run and push, migration-list alignment, static SQL checks, and read-only catalog/privilege comparisons. The already-passing isolated local PostgreSQL tests were not repeated. No Docker/Podman was used.

### Post-migration acceptance and AI Legal Review MVP — 2026-12-11

#### Acceptance

- Read-only remote migration history showed both the verified baseline (`20261211100100`) and pSEO migration (`20261211100200`) aligned local/remote.
- All 12 expected pSEO/legal tables exist. Generated Prisma DMMF matches the remote `information_schema` for 126/126 fields, including nullability; the prior post-push catalog audit also confirmed the 12 tables have RLS and no API-role SELECT grants/policies.
- `FreeReviewUsage` remains RLS-enabled with no browser/API-role policy or grants; its existing Prisma owner path retains the required quota operations. A Prisma production connection performed create/read/count/delete probes within a deliberately failed transaction; the transaction rolled back and no probe rows persisted.
- Existing User/Auth/Order/payment table definitions remained equal to the approved baseline. No account, order, payment, or quota row was read or changed. External authentication and PayPal transaction flows were not invoked because they create external/user-visible side effects; their runtime end-to-end behavior is therefore not certified by this database acceptance.

#### Legal review implementation

- Added an allowlisted official-source fetch/version check for the already researched U.S. Code candidates. It stores only source hash/version, locator and compact metadata; full source text is transient. Rules stay candidates until counsel explicitly approves them.
- Added an opt-in DeepSeek legal-claim triage step with strict output validation and a content/KB/prompt/source fingerprint cache. It does not verify or approve law, claims, rules or releases. Existing contract AI prompts are unchanged.
- Added deterministic page release scanning and dependency records, counsel approval operations, and a final fail-closed publication-state gate checking current content hash, approved legal-KB revision, claim matches and source versions.
- Added reviewer-only internal API endpoints and workflow documentation. No schema/migration, public URL, occupation page, sitemap or deployment changes were made.
- Legal admin endpoints fail closed until operators configure verified licensed counsel emails in the server-only `LEGAL_REVIEWER_EMAILS` variable. `published` currently records a gated release state; no public renderer consumes that state.

#### Verification status

- The production migration acceptance above used only read-only metadata checks plus an intentionally rolled-back Prisma probe. The migration history is aligned.
- TypeScript typecheck, Prisma schema validation and the deterministic legal-review unit tests pass (6/6). Node emits the repository's existing typeless-package ESM warning for the direct TS test runner.
- No live AI provider call, official-source HTTP fetch, attorney approval, page publication, migration, or deployment was performed.

### Occupation pSEO MVP draft pages — 2026-12-11

#### Implemented, in order

- Added one shared data-driven page template at `/pseo-preview/[slug]` and the two proposed target routes `/contracts/photographer-contract-template` and `/contracts/web-developer-contract-template`. All three are draft/noindex; explicit static previews are available for local review. The page bodies differ through each occupation's real service graph, deliverables, commercial risks and discussion topics.
- Photographer draft contains 6 services, 15 deliverables, 11 business-risk prompts and 11 contract topics. Web Developer contains 4 services, 12 deliverables, 8 risks and 9 topics. Every displayed service/deliverable/risk/topic has resolvable business Evidence IDs; source facts and editorial suggestions remain labeled separately.
- pSEO release payloads filter legal source candidates and legal-review-only items. `legalContent.enabled` is false. The pages render no jurisdiction-specific legal rules, and the deterministic Legal Review records both current versions as `no_claims`. An initial Photographer review flagged the word “venue” as a legal-term false positive; the business copy was clarified to “shooting location/site access” without changing the scanner. The first Photographer content snapshot remains an unpublished draft audit history; the corrected snapshot is version 2.
- Draft data was written through existing Supabase models only: `PseoOccupation`, `PseoService`, `PseoSource`, `PseoIngestRun` and `PseoContentRelease`, with `PageLegalReview` created via the existing deterministic review service. No migration/new table was added. Because the current deployed schema has no normalized deliverable/risk/topic/search-evidence tables, those nested, evidence-linked records live in the immutable release JSON payload; search terms retain `searchVolume: null` and pending screenshot evidence is not invented. All six business sources have `allowStore=false` and `allowRedistribute=false`; full source documents were not fetched or stored.
- Reused the Universal Contract Generator. The preview only pre-fills occupation/service and user-checked deliverable names into `serviceTitle` and `serviceDetails`; the user must click through and may edit. Risks, contract-topic prompts, search data, source text and legal rules are excluded from the prefill. Existing non-pSEO generator routing is unchanged; when a pSEO prefill is present, the California selector stays in the Universal Generator rather than discarding the prefill.
- Draft route metadata is `noindex,nofollow,nocache`; all pSEO draft routes are absent from the explicit Sitemap. The two target paths are new routes and do not replace or redirect an existing URL. Existing `/guides/` pages were not changed.

#### Validation

- Supabase read-only verification: Photographer occupation `draft`, 6 DB services, latest release v2 `draft`, 15 deliverables / 11 risks / 11 topics; Web Developer `draft`, 4 services, latest release v1 `draft`, 12 / 8 / 9 respectively. Both legal-review statuses are `no_claims`, `legalContent.enabled=false`, search volumes all null, evidence dangling-reference count zero, and all six business sources keep storage/redistribution disabled.
- `npx tsc --noEmit`, `npx prisma validate`, deterministic Legal Review and occupation-package tests pass (9/9). Next optimized build produced both static preview routes. One pre-existing Browserslist database-age notice remains.
- Headless Chrome at 390px reported `documentElement.scrollWidth=390` and no overflowing elements on the Photographer preview or prefilled generator. Both professions were clicked through to the generator; role and selected deliverable names appeared in editable fields. Desktop Web Developer preview was visually checked at 1440px.
- A transient first seed attempt exceeded a 30-second interactive transaction timeout and rolled back. The importer was changed to batched idempotent writes; Legal Review transactions now have an explicit 30-second timeout. The successful DB verification above reflects only the subsequent committed draft rows.

#### Not done by design

- No existing production URL was changed or redirected, no guide/Sitemap update or deployment occurred. Two new target routes and two local preview routes are implemented as noindex draft pages; no page was publicly published. No legal rule ingestion/AI analysis occurred. The admin legal reviewer allowlist remains a separate operator requirement.
- Real search-volume/KD measurements were not added because current package evidence is editorial seeds/screenshots referenced but not available; no search metrics were invented.
