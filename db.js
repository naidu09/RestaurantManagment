const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'restaurant.db');

// Create database connection with error handling
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
    process.exit(1);
  }
  console.log('Connected to database successfully');
});

// Cleanup on app exit
process.on('exit', () => {
  db.close((err) => {
    if (err) {
      console.error('Error closing database:', err);
    }
  });
});

// Initialize database schema
db.serialize(() => {
  // Users table for admin and staff
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'staff')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Menu table with constraints
  db.run(`CREATE TABLE IF NOT EXISTS menu (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price REAL NOT NULL CHECK(price >= 0),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Add 'category' column to menu table if not exists
  db.all("PRAGMA table_info(menu)", (err, columns) => {
    if (err) {
      console.error('Error checking menu table columns:', err);
      return;
    }
    const hasCategory = columns.some(col => col.name === 'category');
    if (!hasCategory) {
      db.run("ALTER TABLE menu ADD COLUMN category TEXT");
    }
  });

  // Tables table with constraints
  db.run(`CREATE TABLE IF NOT EXISTS tables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'available' CHECK(status IN ('available', 'occupied', 'reserved')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Orders table with constraints and foreign key
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_id INTEGER,
    items TEXT NOT NULL,
    total REAL NOT NULL CHECK(total >= 0),
    status TEXT NOT NULL DEFAULT 'Placed' CHECK(status IN ('Placed', 'Preparing', 'Completed', 'Cancelled')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(table_id) REFERENCES tables(id)
  )`);
  // Add 'order_time' column if not exists
  db.all("PRAGMA table_info(orders)", (err, columns) => {
    if (err) {
      console.error('Error checking orders table columns:', err);
      return;
    }
    const hasOrderTime = columns.some(col => col.name === 'order_time');
    if (!hasOrderTime) {
      db.run("ALTER TABLE orders ADD COLUMN order_time TEXT");
    }
  });

  // Insert default admin if not exists
  db.get("SELECT * FROM users WHERE username = 'admin'", (err, row) => {
    if (err) {
      console.error('Error checking for default admin:', err);
      return;
    }
    if (!row) {
      db.run("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", 
        ['admin', 'admin123', 'admin'],
        function(err) {
          if (err) {
            console.error('Error creating default admin:', err);
          } else {
            console.log('Default admin user created successfully');
          }
        }
      );
    } else {
      console.log('Default admin user already exists');
    }
  });
});

module.exports = db;
