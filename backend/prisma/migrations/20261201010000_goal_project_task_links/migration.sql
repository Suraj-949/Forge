-- Add the fields needed to connect tasks to milestones and describe project plans.
ALTER TABLE "Milestone" ADD COLUMN "description" TEXT;
ALTER TABLE "Project" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "Project" ADD COLUMN "deadline" TIMESTAMP(3);
ALTER TABLE "Task" ADD COLUMN "milestoneId" UUID;

CREATE INDEX "Task_milestoneId_idx" ON "Task"("milestoneId");

ALTER TABLE "Task" ADD CONSTRAINT "Task_milestoneId_fkey"
    FOREIGN KEY ("milestoneId") REFERENCES "Milestone"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
