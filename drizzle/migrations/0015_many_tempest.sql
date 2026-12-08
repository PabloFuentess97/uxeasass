ALTER TABLE "services" ALTER COLUMN "category" SET DATA TYPE text;--> statement-breakpoint
UPDATE "services" SET "category" = CASE "category"
  WHEN 'web-design' THEN 'radio-links'
  WHEN 'saas' THEN 'fiber'
  WHEN 'ecommerce' THEN 'cctv'
  WHEN 'seo' THEN 'network'
  WHEN 'branding' THEN 'voip'
  ELSE "category"
END;--> statement-breakpoint
DROP TYPE "public"."service_category";--> statement-breakpoint
CREATE TYPE "public"."service_category" AS ENUM('radio-links', 'fiber', 'cctv', 'network', 'voip', 'maintenance');--> statement-breakpoint
ALTER TABLE "services" ALTER COLUMN "category" SET DATA TYPE "public"."service_category" USING "category"::"public"."service_category";