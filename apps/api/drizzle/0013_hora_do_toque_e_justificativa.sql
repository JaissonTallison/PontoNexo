ALTER TABLE "employers" ALTER COLUMN "require_presence" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "punch_records" ADD COLUMN "received_at" timestamp with time zone;--> statement-breakpoint
-- Padrão passa a ser "também fora da área, com justificativa" (o empregador pode restringir no painel).
UPDATE "employers" SET "require_presence" = false;
