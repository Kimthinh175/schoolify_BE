-- =============================================================================
-- Schoolify Schema Cleanup & Migration (39 -> 35 tables)
-- Idempotent PostgreSQL script to run BEFORE `npx prisma db push` on existing DBs
-- Preserves 100% of existing `news_categories` rows by renaming -> `categories`
-- =============================================================================

BEGIN;

-- 1. Drop legacy forum_posts -> categories FK & column before replacing `categories`
ALTER TABLE IF EXISTS "forum_posts" DROP CONSTRAINT IF EXISTS "forum_posts_category_id_fkey";
ALTER TABLE IF EXISTS "forum_posts" DROP COLUMN IF EXISTS "category_id";
ALTER TABLE IF EXISTS "forum_posts" DROP COLUMN IF EXISTS "content_format";

-- 2. Safely replace legacy empty `categories` table with `news_categories` (preserving all rows & FKs)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'news_categories'
  ) THEN
    DROP TABLE IF EXISTS "categories" CASCADE;
    ALTER TABLE "news_categories" RENAME TO "categories";
  END IF;
END $$;

-- Drop unused columns on renamed `categories`
ALTER TABLE IF EXISTS "categories" DROP CONSTRAINT IF EXISTS "news_categories_parent_id_fkey";
ALTER TABLE IF EXISTS "categories" DROP CONSTRAINT IF EXISTS "categories_parent_id_fkey";
ALTER TABLE IF EXISTS "categories" DROP COLUMN IF EXISTS "parent_id";
ALTER TABLE IF EXISTS "categories" DROP COLUMN IF EXISTS "meta_keywords";

-- 3. Drop dead / redundant tables & their FKs
ALTER TABLE IF EXISTS "questions" DROP CONSTRAINT IF EXISTS "questions_bank_id_fkey";
ALTER TABLE IF EXISTS "questions" DROP COLUMN IF EXISTS "bank_id";
ALTER TABLE IF EXISTS "questions" DROP COLUMN IF EXISTS "type";
ALTER TABLE IF EXISTS "questions" DROP COLUMN IF EXISTS "cognitive_tag";

ALTER TABLE IF EXISTS "exam_submissions" DROP CONSTRAINT IF EXISTS "exam_submissions_bank_id_fkey";
ALTER TABLE IF EXISTS "exam_submissions" DROP COLUMN IF EXISTS "bank_id";
ALTER TABLE IF EXISTS "exam_submissions" DROP COLUMN IF EXISTS "graded_at";

DROP TABLE IF EXISTS "submission_answers" CASCADE;
DROP TABLE IF EXISTS "semantic_checkpoint_logs" CASCADE;
DROP TABLE IF EXISTS "question_banks" CASCADE;

-- 4. Drop legacy B2B / unused columns on active tables
ALTER TABLE IF EXISTS "subscription_packages" DROP CONSTRAINT IF EXISTS "subscription_packages_creator_id_fkey";
ALTER TABLE IF EXISTS "subscription_packages"
  DROP COLUMN IF EXISTS "creator_id",
  DROP COLUMN IF EXISTS "max_teachers",
  DROP COLUMN IF EXISTS "max_students_total",
  DROP COLUMN IF EXISTS "max_classes",
  DROP COLUMN IF EXISTS "max_students_per_class",
  DROP COLUMN IF EXISTS "storage_limit_gb",
  DROP COLUMN IF EXISTS "can_sell_courses",
  DROP COLUMN IF EXISTS "custom_features";

ALTER TABLE IF EXISTS "orders" DROP CONSTRAINT IF EXISTS "orders_seller_id_fkey";
ALTER TABLE IF EXISTS "orders" DROP COLUMN IF EXISTS "seller_id";

ALTER TABLE IF EXISTS "answers" DROP COLUMN IF EXISTS "img_url";

ALTER TABLE IF EXISTS "store_items" DROP CONSTRAINT IF EXISTS "store_items_user_id_fkey";
ALTER TABLE IF EXISTS "store_items"
  DROP COLUMN IF EXISTS "user_id",
  DROP COLUMN IF EXISTS "expired";

ALTER TABLE IF EXISTS "achievements" DROP COLUMN IF EXISTS "reward_diamonds";

-- Migrate any legacy `unlocked_manually` flags into `basic_unlocked_manually` before dropping
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'student_chapter_progress' AND column_name = 'unlocked_manually'
  ) THEN
    UPDATE "student_chapter_progress"
    SET "basic_unlocked_manually" = true
    WHERE "unlocked_manually" = true AND "basic_unlocked_manually" = false;
    ALTER TABLE "student_chapter_progress" DROP COLUMN "unlocked_manually";
  END IF;
END $$;

ALTER TABLE IF EXISTS "news_articles"
  DROP COLUMN IF EXISTS "share_count",
  DROP COLUMN IF EXISTS "bookmark_count",
  DROP COLUMN IF EXISTS "subject_slugs",
  DROP COLUMN IF EXISTS "target_roles",
  DROP COLUMN IF EXISTS "related_article_ids",
  DROP COLUMN IF EXISTS "meta_keywords",
  DROP COLUMN IF EXISTS "og_title",
  DROP COLUMN IF EXISTS "og_description",
  DROP COLUMN IF EXISTS "structured_data",
  DROP COLUMN IF EXISTS "author_avatar",
  DROP COLUMN IF EXISTS "allow_comments",
  DROP COLUMN IF EXISTS "reviewer_id",
  DROP COLUMN IF EXISTS "rejected_reason",
  DROP COLUMN IF EXISTS "last_edited_by";

-- 5. Drop unused PostgreSQL enum types
DROP TYPE IF EXISTS "SubscriptionStatus";
DROP TYPE IF EXISTS "QuestionType";

COMMIT;
