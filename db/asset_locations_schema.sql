CREATE TABLE IF NOT EXISTS asset_locations (
  id SERIAL PRIMARY KEY,
  location_name VARCHAR(100) NOT NULL,
  building_name VARCHAR(100),
  floor_number VARCHAR(10),
  room_number VARCHAR(20),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
