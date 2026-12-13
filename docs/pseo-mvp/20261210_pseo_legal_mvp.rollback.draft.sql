-- DRAFT ONLY — destructive rollback for the pSEO migration above.
-- This drops all pSEO/legal review data created by the draft. Take a backup and verify
-- no application version depends on these tables before approval and execution.
-- Existing authentication, user, account, session, order and payment tables are not named here.
-- Intentionally retains RLS and revoked anon/authenticated/service_role grants on FreeReviewUsage;
-- quota routes continue through the owner-backed Prisma connection. Rollback does not undo this security fix.

DROP TABLE IF EXISTS public."page_legal_dependency";
DROP TABLE IF EXISTS public."page_legal_claim";
DROP TABLE IF EXISTS public."page_legal_review";
DROP TABLE IF EXISTS public."pseo_content_release";
DROP TABLE IF EXISTS public."pseo_rule_applicability";
DROP TABLE IF EXISTS public."legal_evidence";
DROP TABLE IF EXISTS public."legal_rules";
DROP TABLE IF EXISTS public."pseo_service";
DROP TABLE IF EXISTS public."pseo_occupation";
DROP TABLE IF EXISTS public."pseo_ingest_run";
DROP TABLE IF EXISTS public."pseo_source_version";
DROP TABLE IF EXISTS public."pseo_source";
