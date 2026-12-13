-- Production migration candidate generated from the pSEO models in prisma/schema.prisma.
-- Not applied to Supabase. Before use: establish/verify the remote baseline, check for name conflicts,
-- confirm backup/restore and RLS expectations, then review with the database owner.
-- Adds only pSEO tables and hardens FreeReviewUsage API-role access; auth/user/account/session/order/payment data is untouched.
-- All new public tables have RLS enabled and no client policies (default deny).
-- Explicitly removes inherited grants from anon/authenticated/service_role when those roles exist;
-- Prisma server connection/owner is the only intended application path in this MVP.
-- No source documents or contract bodies are loaded by this migration.

DO $$
BEGIN
  IF to_regclass('public."FreeReviewUsage"') IS NULL THEN
    RAISE EXCEPTION 'pSEO migration aborted: expected public.FreeReviewUsage table is missing';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = ANY (ARRAY['pseo_source', 'pseo_source_version', 'pseo_ingest_run', 'pseo_occupation', 'pseo_service', 'legal_rules', 'legal_evidence', 'pseo_rule_applicability', 'pseo_content_release', 'page_legal_review', 'page_legal_claim', 'page_legal_dependency']::text[])
  ) THEN
    RAISE EXCEPTION 'pSEO migration aborted: one or more target relation names already exist in public';
  END IF;
END $$;

-- CreateTable
CREATE TABLE "pseo_source" (
    "id" TEXT NOT NULL,
    "source_key" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "provider" TEXT,
    "property_id" TEXT,
    "engine" TEXT,
    "publisher" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "canonical_url" TEXT NOT NULL,
    "license_name" TEXT,
    "license_url" TEXT,
    "terms_url" TEXT,
    "allow_store" BOOLEAN NOT NULL DEFAULT false,
    "allow_redistribute" BOOLEAN NOT NULL DEFAULT false,
    "access_method" TEXT NOT NULL,
    "checked_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pseo_source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pseo_source_version" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "external_version" TEXT,
    "published_at" TIMESTAMP(3),
    "retrieved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content_hash" TEXT NOT NULL,
    "locator_scheme" TEXT,
    "parser_version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'current',

    CONSTRAINT "pseo_source_version_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pseo_ingest_run" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "source_version_id" TEXT,
    "run_type" TEXT NOT NULL,
    "request_fingerprint" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'started',
    "records_seen" INTEGER NOT NULL DEFAULT 0,
    "records_accepted" INTEGER NOT NULL DEFAULT 0,
    "records_rejected" INTEGER NOT NULL DEFAULT 0,
    "error_summary" TEXT,

    CONSTRAINT "pseo_ingest_run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pseo_occupation" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "soc_code" TEXT,
    "taxonomy" TEXT,
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "summary" TEXT,

    CONSTRAINT "pseo_occupation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pseo_service" (
    "id" TEXT NOT NULL,
    "occupation_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'candidate',

    CONSTRAINT "pseo_service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_rules" (
    "id" TEXT NOT NULL,
    "rule_key" TEXT NOT NULL,
    "jurisdiction" TEXT NOT NULL,
    "citation" TEXT NOT NULL,
    "rule_type" TEXT NOT NULL,
    "rule_summary" TEXT NOT NULL,
    "effective_from" DATE,
    "effective_to" DATE,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_version_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "review_due_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_evidence" (
    "id" TEXT NOT NULL,
    "legal_rule_id" TEXT NOT NULL,
    "source_version_id" TEXT NOT NULL,
    "locator" TEXT NOT NULL,
    "evidence_summary" TEXT NOT NULL,
    "quote_excerpt" TEXT,
    "evidence_role" TEXT NOT NULL,
    "verified_at" TIMESTAMP(3),
    "verified_by" TEXT,

    CONSTRAINT "legal_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pseo_rule_applicability" (
    "id" TEXT NOT NULL,
    "legal_rule_id" TEXT NOT NULL,
    "occupation_id" TEXT,
    "service_id" TEXT,
    "conditions" JSONB NOT NULL DEFAULT '{}',
    "applicability_summary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'candidate',
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by" TEXT,

    CONSTRAINT "pseo_rule_applicability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pseo_content_release" (
    "id" TEXT NOT NULL,
    "page_key" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "payload_hash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "published_at" TIMESTAMP(3),
    "last_reviewed_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pseo_content_release_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_legal_review" (
    "id" TEXT NOT NULL,
    "content_release_id" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "legal_kb_revision" TEXT NOT NULL,
    "review_engine_version" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "risk_level" TEXT NOT NULL DEFAULT 'unknown',
    "report" JSONB NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by" TEXT,

    CONSTRAINT "page_legal_review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_legal_claim" (
    "id" TEXT NOT NULL,
    "review_id" TEXT NOT NULL,
    "claim_key" TEXT NOT NULL,
    "claim_text" TEXT NOT NULL,
    "locator" TEXT NOT NULL,
    "claim_type" TEXT NOT NULL,
    "risk_level" TEXT NOT NULL,
    "analysis" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unmatched',

    CONSTRAINT "page_legal_claim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "page_legal_dependency" (
    "page_legal_claim_id" TEXT NOT NULL,
    "legal_rule_id" TEXT NOT NULL,
    "source_version_id" TEXT NOT NULL,
    "dependency_role" TEXT NOT NULL,
    "applicability_result" TEXT NOT NULL,
    "rule_status_at_review" TEXT NOT NULL,

    CONSTRAINT "page_legal_dependency_pkey" PRIMARY KEY ("page_legal_claim_id","legal_rule_id","source_version_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pseo_source_source_key_key" ON "pseo_source"("source_key");

-- CreateIndex
CREATE INDEX "pseo_source_domain_status_idx" ON "pseo_source"("domain", "status");

-- CreateIndex
CREATE INDEX "pseo_source_version_source_id_retrieved_at_idx" ON "pseo_source_version"("source_id", "retrieved_at");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_source_version_source_id_content_hash_key" ON "pseo_source_version"("source_id", "content_hash");

-- CreateIndex
CREATE INDEX "pseo_ingest_run_status_started_at_idx" ON "pseo_ingest_run"("status", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_ingest_run_source_id_request_fingerprint_key" ON "pseo_ingest_run"("source_id", "request_fingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_occupation_slug_key" ON "pseo_occupation"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_occupation_taxonomy_soc_code_key" ON "pseo_occupation"("taxonomy", "soc_code");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_service_occupation_id_slug_key" ON "pseo_service"("occupation_id", "slug");

-- CreateIndex
CREATE INDEX "legal_rules_status_jurisdiction_effective_from_effective_to_idx" ON "legal_rules"("status", "jurisdiction", "effective_from", "effective_to");

-- CreateIndex
CREATE UNIQUE INDEX "legal_rules_rule_key_source_version_id_key" ON "legal_rules"("rule_key", "source_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "legal_evidence_legal_rule_id_source_version_id_locator_evid_key" ON "legal_evidence"("legal_rule_id", "source_version_id", "locator", "evidence_role");

-- CreateIndex
CREATE INDEX "pseo_rule_applicability_legal_rule_id_status_idx" ON "pseo_rule_applicability"("legal_rule_id", "status");

-- CreateIndex
CREATE INDEX "pseo_content_release_status_updated_at_idx" ON "pseo_content_release"("status", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_content_release_page_key_version_key" ON "pseo_content_release"("page_key", "version");

-- CreateIndex
CREATE UNIQUE INDEX "pseo_content_release_page_key_payload_hash_key" ON "pseo_content_release"("page_key", "payload_hash");

-- CreateIndex
CREATE INDEX "page_legal_review_status_risk_level_started_at_idx" ON "page_legal_review"("status", "risk_level", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "page_legal_review_content_release_id_content_hash_legal_kb__key" ON "page_legal_review"("content_release_id", "content_hash", "legal_kb_revision", "review_engine_version");

-- CreateIndex
CREATE UNIQUE INDEX "page_legal_claim_review_id_claim_key_key" ON "page_legal_claim"("review_id", "claim_key");

-- CreateIndex
CREATE INDEX "page_legal_dependency_legal_rule_id_source_version_id_idx" ON "page_legal_dependency"("legal_rule_id", "source_version_id");

-- AddForeignKey
ALTER TABLE "pseo_source_version" ADD CONSTRAINT "pseo_source_version_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "pseo_source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pseo_ingest_run" ADD CONSTRAINT "pseo_ingest_run_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "pseo_source"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pseo_ingest_run" ADD CONSTRAINT "pseo_ingest_run_source_version_id_fkey" FOREIGN KEY ("source_version_id") REFERENCES "pseo_source_version"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pseo_service" ADD CONSTRAINT "pseo_service_occupation_id_fkey" FOREIGN KEY ("occupation_id") REFERENCES "pseo_occupation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_rules" ADD CONSTRAINT "legal_rules_source_version_id_fkey" FOREIGN KEY ("source_version_id") REFERENCES "pseo_source_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_evidence" ADD CONSTRAINT "legal_evidence_legal_rule_id_fkey" FOREIGN KEY ("legal_rule_id") REFERENCES "legal_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_evidence" ADD CONSTRAINT "legal_evidence_source_version_id_fkey" FOREIGN KEY ("source_version_id") REFERENCES "pseo_source_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pseo_rule_applicability" ADD CONSTRAINT "pseo_rule_applicability_legal_rule_id_fkey" FOREIGN KEY ("legal_rule_id") REFERENCES "legal_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pseo_rule_applicability" ADD CONSTRAINT "pseo_rule_applicability_occupation_id_fkey" FOREIGN KEY ("occupation_id") REFERENCES "pseo_occupation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pseo_rule_applicability" ADD CONSTRAINT "pseo_rule_applicability_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "pseo_service"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_legal_review" ADD CONSTRAINT "page_legal_review_content_release_id_fkey" FOREIGN KEY ("content_release_id") REFERENCES "pseo_content_release"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_legal_claim" ADD CONSTRAINT "page_legal_claim_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "page_legal_review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_legal_dependency" ADD CONSTRAINT "page_legal_dependency_page_legal_claim_id_fkey" FOREIGN KEY ("page_legal_claim_id") REFERENCES "page_legal_claim"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_legal_dependency" ADD CONSTRAINT "page_legal_dependency_legal_rule_id_fkey" FOREIGN KEY ("legal_rule_id") REFERENCES "legal_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "page_legal_dependency" ADD CONSTRAINT "page_legal_dependency_source_version_id_fkey" FOREIGN KEY ("source_version_id") REFERENCES "pseo_source_version"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Private by default: no policies grant browser/API roles access to legal or review data.
ALTER TABLE public."pseo_source" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_source" FROM PUBLIC;
ALTER TABLE public."pseo_source_version" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_source_version" FROM PUBLIC;
ALTER TABLE public."pseo_ingest_run" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_ingest_run" FROM PUBLIC;
ALTER TABLE public."pseo_occupation" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_occupation" FROM PUBLIC;
ALTER TABLE public."pseo_service" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_service" FROM PUBLIC;
ALTER TABLE public."legal_rules" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."legal_rules" FROM PUBLIC;
ALTER TABLE public."legal_evidence" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."legal_evidence" FROM PUBLIC;
ALTER TABLE public."pseo_rule_applicability" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_rule_applicability" FROM PUBLIC;
ALTER TABLE public."pseo_content_release" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."pseo_content_release" FROM PUBLIC;
ALTER TABLE public."page_legal_review" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."page_legal_review" FROM PUBLIC;
ALTER TABLE public."page_legal_claim" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."page_legal_claim" FROM PUBLIC;
ALTER TABLE public."page_legal_dependency" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."page_legal_dependency" FROM PUBLIC;

-- FreeReviewUsage is accessed only by the Next.js server through Prisma as the table owner
-- (postgres has BYPASSRLS). No browser or Supabase REST policy is needed or safe here.
ALTER TABLE public."FreeReviewUsage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."FreeReviewUsage" FROM PUBLIC;

DO $$
DECLARE
  table_name text;
  role_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'pseo_source','pseo_source_version','pseo_ingest_run','pseo_occupation','pseo_service',
    'legal_rules','legal_evidence','pseo_rule_applicability','pseo_content_release',
    'page_legal_review','page_legal_claim','page_legal_dependency','FreeReviewUsage'
  ] LOOP
    FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM %I', table_name, role_name);
      END IF;
    END LOOP;
  END LOOP;
END $$;

