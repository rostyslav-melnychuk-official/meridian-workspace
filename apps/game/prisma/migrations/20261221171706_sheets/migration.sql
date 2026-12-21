-- CreateTable
CREATE TABLE "sheet" (
    "id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "assignee_id" UUID,
    "status" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "hero_name" TEXT NOT NULL,
    "real_name" TEXT NOT NULL DEFAULT '',
    "brawler" SMALLINT NOT NULL DEFAULT 0,
    "stuntman" SMALLINT NOT NULL DEFAULT 0,
    "tactician" SMALLINT NOT NULL DEFAULT 0,
    "symbol" SMALLINT NOT NULL DEFAULT 0,
    "power_reserve" SMALLINT NOT NULL DEFAULT 0,
    "origin" TEXT NOT NULL DEFAULT '',
    "abilities" TEXT NOT NULL DEFAULT '',
    "limitations" TEXT NOT NULL DEFAULT '',
    "signature_moves" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allies_and_enemies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sheet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sheet_campaign_id_idx" ON "sheet"("campaign_id");

-- AddForeignKey
ALTER TABLE "sheet" ADD CONSTRAINT "sheet_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written (character-sheets spec): limits as a last guard behind the domain, and at most one
-- active sheet per player per campaign, so two concurrent creates or assigns can't both win.
ALTER TABLE "sheet" ADD CONSTRAINT "sheet_status_check" CHECK ("status" IN ('active', 'archived'));
ALTER TABLE "sheet" ADD CONSTRAINT "sheet_stats_check" CHECK (
  "brawler" BETWEEN -6 AND 6 AND "stuntman" BETWEEN -6 AND 6
  AND "tactician" BETWEEN -6 AND 6 AND "symbol" BETWEEN -6 AND 6
);
ALTER TABLE "sheet" ADD CONSTRAINT "sheet_power_reserve_check" CHECK ("power_reserve" BETWEEN 0 AND 5);
ALTER TABLE "sheet" ADD CONSTRAINT "sheet_version_check" CHECK ("version" >= 1);

CREATE UNIQUE INDEX "sheet_one_active_per_player" ON "sheet"("campaign_id", "assignee_id")
  WHERE "status" = 'active' AND "assignee_id" IS NOT NULL;
