-- A car that belongs to someone else (e.g. 1376, Jiju's) pays the management a percentage of each running day's profit
-- (instead of a fixed charge), and a day the car did not run can say why. Run once on older databases.
ALTER TABLE taxi_vehicles ADD COLUMN mgmt_cut_pct DECIMAL(5,2) NOT NULL DEFAULT 0;
ALTER TABLE taxi_trips ADD COLUMN leave_reason VARCHAR(30) NOT NULL DEFAULT '';
