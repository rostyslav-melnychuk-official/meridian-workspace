-- CreateTable
CREATE TABLE "campaign" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "invite_code" TEXT NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_member" (
    "campaign_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "membership" TEXT NOT NULL,
    "joined_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "campaign_member_pkey" PRIMARY KEY ("campaign_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "campaign_invite_code_key" ON "campaign"("invite_code");

-- CreateIndex
CREATE INDEX "campaign_member_user_id_idx" ON "campaign_member"("user_id");

-- AddForeignKey
ALTER TABLE "campaign_member" ADD CONSTRAINT "campaign_member_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written (ADR-020): membership is 'gm' or 'player', and a campaign has exactly one GM.
ALTER TABLE "campaign_member" ADD CONSTRAINT "campaign_member_membership_check" CHECK ("membership" IN ('gm', 'player'));

CREATE UNIQUE INDEX "campaign_member_one_gm_key" ON "campaign_member"("campaign_id") WHERE "membership" = 'gm';
