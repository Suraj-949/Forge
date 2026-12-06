CREATE TABLE "Page" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL DEFAULT 'Untitled',
    "content" JSONB,
    "icon" VARCHAR(32),
    "coverUrl" VARCHAR(2048),
    "isFavorite" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "pageType" VARCHAR(16) NOT NULL DEFAULT 'page',
    "journalDate" DATE,
    "parentId" UUID,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Page_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PageTaskLink" (
    "pageId" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageTaskLink_pkey" PRIMARY KEY ("pageId", "taskId")
);

CREATE TABLE "PageProjectLink" (
    "pageId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageProjectLink_pkey" PRIMARY KEY ("pageId", "projectId")
);

CREATE TABLE "PageGoalLink" (
    "pageId" UUID NOT NULL,
    "goalId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageGoalLink_pkey" PRIMARY KEY ("pageId", "goalId")
);

CREATE UNIQUE INDEX "Page_userId_journalDate_key" ON "Page"("userId", "journalDate");
CREATE INDEX "Page_userId_updatedAt_idx" ON "Page"("userId", "updatedAt");
CREATE INDEX "Page_userId_isArchived_idx" ON "Page"("userId", "isArchived");
CREATE INDEX "Page_userId_parentId_idx" ON "Page"("userId", "parentId");
CREATE INDEX "Page_userId_pageType_journalDate_idx" ON "Page"("userId", "pageType", "journalDate");
CREATE INDEX "PageTaskLink_taskId_idx" ON "PageTaskLink"("taskId");
CREATE INDEX "PageProjectLink_projectId_idx" ON "PageProjectLink"("projectId");
CREATE INDEX "PageGoalLink_goalId_idx" ON "PageGoalLink"("goalId");

ALTER TABLE "Page"
    ADD CONSTRAINT "Page_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Page"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Page"
    ADD CONSTRAINT "Page_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageTaskLink"
    ADD CONSTRAINT "PageTaskLink_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageTaskLink"
    ADD CONSTRAINT "PageTaskLink_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageProjectLink"
    ADD CONSTRAINT "PageProjectLink_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageProjectLink"
    ADD CONSTRAINT "PageProjectLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageGoalLink"
    ADD CONSTRAINT "PageGoalLink_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "Page"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PageGoalLink"
    ADD CONSTRAINT "PageGoalLink_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "Goal"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
