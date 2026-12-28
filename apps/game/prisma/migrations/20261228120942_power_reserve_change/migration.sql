-- CreateTable
CREATE TABLE "power_reserve_change" (
    "id" UUID NOT NULL,
    "sheet_id" UUID NOT NULL,
    "sheet_version" INTEGER NOT NULL,
    "from_level" SMALLINT NOT NULL,
    "to_level" SMALLINT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "changed_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "power_reserve_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "power_reserve_change_sheet_id_sheet_version_key" ON "power_reserve_change"("sheet_id", "sheet_version");

-- AddForeignKey
ALTER TABLE "power_reserve_change" ADD CONSTRAINT "power_reserve_change_sheet_id_fkey" FOREIGN KEY ("sheet_id") REFERENCES "sheet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hand-written (character-sheets spec): limits as a last guard behind the domain.
ALTER TABLE "power_reserve_change" ADD CONSTRAINT "power_reserve_change_levels_check" CHECK (
  "from_level" BETWEEN 0 AND 5 AND "to_level" BETWEEN 0 AND 5 AND "from_level" <> "to_level"
);
