-- Create partial unique index to prevent double booking
-- Only one booking per turf/date/hour for active statuses
CREATE UNIQUE INDEX "Booking_turf_date_hour_unique"
ON "Booking" ("turfId", "date", "startHour")
WHERE "status" IN ('PENDING', 'PAID', 'APPROVED', 'COMPLETED');