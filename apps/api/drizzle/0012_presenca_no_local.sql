ALTER TABLE "geofences" DROP CONSTRAINT "geofences_radius";--> statement-breakpoint
ALTER TABLE "employers" ADD COLUMN "require_presence" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "geofences" ADD CONSTRAINT "geofences_radius" CHECK ("geofences"."radius_m" BETWEEN 2 AND 5000);