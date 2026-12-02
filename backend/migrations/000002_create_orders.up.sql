CREATE TABLE IF NOT EXISTS orders (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT NOT NULL,
  courier_id       INT NULL,
  pickup_location  VARCHAR(255) NOT NULL,
  dropoff_location VARCHAR(255) NOT NULL,
  package_details  TEXT NOT NULL,
  delivery_time    DATETIME NOT NULL,
  status           ENUM('pending','assigned','accepted','picked_up','in_transit','delivered','cancelled')
                   NOT NULL DEFAULT 'pending',
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)    REFERENCES users(id),
  FOREIGN KEY (courier_id) REFERENCES users(id)
);