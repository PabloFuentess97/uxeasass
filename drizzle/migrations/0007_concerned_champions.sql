ALTER TABLE "invoices" ADD COLUMN "verifactu_hash" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "verifactu_prev_hash" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "verifactu_qr" text;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "verifactu_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "verifactu_mode" text DEFAULT 'no-verifactu' NOT NULL;