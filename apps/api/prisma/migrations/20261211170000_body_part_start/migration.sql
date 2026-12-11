-- Milestone 6d: the starting shape (docs/ARCHITECTURE.md, "Starting shape for experienced lifters").

-- CreateTable
CREATE TABLE "body_part_start" (
    "id" UUID NOT NULL,
    "userId" TEXT NOT NULL,
    "bodyPart" "body_part" NOT NULL,
    "start" DECIMAL(5,4) NOT NULL,
    "windowEndsOn" DATE NOT NULL,
    "workoutId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "body_part_start_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "body_part_start_userId_bodyPart_createdAt_idx" ON "body_part_start"("userId", "bodyPart", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "body_part_start_userId_bodyPart_workoutId_key" ON "body_part_start"("userId", "bodyPart", "workoutId");

-- AddForeignKey
ALTER TABLE "body_part_start" ADD CONSTRAINT "body_part_start_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Hand-edited below this line.

-- Prisma's schema language has no CHECK constraints, so this one lives only here: a start
-- is 0 to 0.5 (STARTING_SHAPE.max in packages/shared/src/starting-shape.ts).
ALTER TABLE "body_part_start" ADD CONSTRAINT "body_part_start_start_check" CHECK ("start" BETWEEN 0 AND 0.5);
