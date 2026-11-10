CREATE TYPE "public"."site_status" AS ENUM('up', 'down', 'unknown');--> statement-breakpoint
CREATE TABLE "monitored_sites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"domain" text,
	"check_interval_minutes" integer DEFAULT 5 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"last_checked_at" timestamp with time zone,
	"last_status" "site_status" DEFAULT 'unknown' NOT NULL,
	"domain_expires_at" date,
	"ssl_expires_at" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "monitoring_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"type" text NOT NULL,
	"severity" text NOT NULL,
	"message" text NOT NULL,
	"acknowledged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "monitoring_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"site_id" uuid NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"up" boolean NOT NULL,
	"http_status" integer,
	"response_time_ms" integer,
	"error" text
);
--> statement-breakpoint
ALTER TABLE "monitored_sites" ADD CONSTRAINT "monitored_sites_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_alerts" ADD CONSTRAINT "monitoring_alerts_site_id_monitored_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."monitored_sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monitoring_checks" ADD CONSTRAINT "monitoring_checks_site_id_monitored_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."monitored_sites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "monitored_sites_customer_idx" ON "monitored_sites" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "monitored_sites_enabled_idx" ON "monitored_sites" USING btree ("enabled");--> statement-breakpoint
CREATE INDEX "monitoring_alerts_site_type_idx" ON "monitoring_alerts" USING btree ("site_id","type");--> statement-breakpoint
CREATE INDEX "monitoring_checks_site_checked_idx" ON "monitoring_checks" USING btree ("site_id","checked_at");