-- Payments made to the owner of a car (e.g. jiju for 1376) in any amount, and the date from which that car's owner account counts.
ALTER TABLE taxi_vehicles ADD COLUMN account_start DATE NULL;
CREATE TABLE IF NOT EXISTS taxi_partner_payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT UNSIGNED NOT NULL,
  pay_date DATE NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  mode VARCHAR(10) NOT NULL DEFAULT '',
  note VARCHAR(200) NOT NULL DEFAULT '',
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_partner_pay_vehicle (vehicle_id, pay_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
