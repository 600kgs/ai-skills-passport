ALTER TABLE "skill_awards" ALTER COLUMN "source" DROP DEFAULT;--> statement-breakpoint
-- the deleted-row note from before records were entered on the website
UPDATE "skill_awards" SET "error" = NULL WHERE "error" = 'no longer in the sheet';
