ALTER TABLE "services" ADD COLUMN "next_billing_at" date;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "recurring_billing_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "recurring_billing_auto_issue" boolean DEFAULT false NOT NULL;