-- Toll collected from customers (handed over by the driver with the day's cash / online), the FASTag recharge account,
-- and expenses that can be spread over several months and carry a "next due" reminder. Run once on older databases.
ALTER TABLE taxi_trips ADD COLUMN toll_cash DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE taxi_trips ADD COLUMN toll_online DECIMAL(10,2) NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS taxi_fastag_recharges (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  recharge_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  note VARCHAR(200) NOT NULL DEFAULT '',
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fastag_vehicle (vehicle_id, recharge_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE taxi_expenses MODIFY category VARCHAR(30) NOT NULL;
ALTER TABLE taxi_expenses ADD COLUMN spread_months TINYINT UNSIGNED NOT NULL DEFAULT 1;
ALTER TABLE taxi_expenses ADD COLUMN next_due_date DATE NULL;
ALTER TABLE taxi_expenses ADD COLUMN next_due_km DECIMAL(10,1) NULL;
ALTER TABLE taxi_vehicle_services ADD COLUMN expense_id INT UNSIGNED NULL;
