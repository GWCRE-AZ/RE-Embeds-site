-- Tabs table for storing infographic configurations
CREATE TABLE IF NOT EXISTS tabs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  iframe_url TEXT NOT NULL,
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Admin credentials table
CREATE TABLE IF NOT EXISTS admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  password_hash TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_tabs_sort_order ON tabs(sort_order);

-- Insert default admin password (will be 'admin123' - CHANGE IMMEDIATELY!)
-- Fix Bug #41: Default is plaintext for initial setup only
-- IMPORTANT: Change this password immediately after first login to enable secure PBKDF2 hashing
-- The system will automatically hash new passwords when changed via the admin panel
INSERT INTO admin_credentials (id, password_hash) VALUES (1, 'admin123');
