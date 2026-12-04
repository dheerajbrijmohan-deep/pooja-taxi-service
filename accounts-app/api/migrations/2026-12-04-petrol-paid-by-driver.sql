-- Petrol paid by the driver out of the day's payout (like the CNG fills he pays): it is taken off the cash he hands over. Run once on older databases.
ALTER TABLE taxi_trips ADD COLUMN petrol_driver_amount DECIMAL(10,2) NOT NULL DEFAULT 0;
