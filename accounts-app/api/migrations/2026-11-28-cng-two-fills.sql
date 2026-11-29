-- CNG fills: the day's CNG total (cng_kg, cng_amount) stays as it is; these two columns hold the part of it that was
-- the SECOND fill, paid by the driver from the day's trip money. The first fill is the total minus this (paid by the owner by UPI).
ALTER TABLE taxi_trips ADD COLUMN cng2_kg DECIMAL(8,2) NOT NULL DEFAULT 0 AFTER cng_amount;
ALTER TABLE taxi_trips ADD COLUMN cng2_amount DECIMAL(10,2) NOT NULL DEFAULT 0 AFTER cng2_kg;
