-- CreateTable
CREATE TABLE "ping" (
    "id" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ping_pkey" PRIMARY KEY ("id")
);

-- Walking skeleton: the row Ping reads (hand-written).
INSERT INTO "ping" ("id", "message", "updated_at") VALUES (1, 'pong', CURRENT_TIMESTAMP);
