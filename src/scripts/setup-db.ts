import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const setupDatabase = async () => {
  // Connect to postgres database to create our database
  const adminPool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'flights', // Connect to default postgres database
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'pass',
  });

  try {
    console.log('Creating database...');
    
    // Drop and recreate database
    await adminPool.query(`DROP DATABASE IF EXISTS ${process.env.DATABASE_NAME || 'flight_booking'}`);
    await adminPool.query(`CREATE DATABASE ${process.env.DATABASE_NAME || 'flight_booking'}`);
    
    console.log('Database created successfully');
    await adminPool.end();

    // Connect to the new database to create tables
    const pool = new Pool({
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        database: process.env.DB_NAME || 'flights', // Connect to default postgres database
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'pass',
    });

    console.log('Creating tables...');

    // Create flights table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS flights (
        id VARCHAR(36) PRIMARY KEY,
        flight_number VARCHAR(20) NOT NULL,
        provider VARCHAR(100) NOT NULL,
        carrier VARCHAR(100) NOT NULL,
        origin VARCHAR(3) NOT NULL,
        destination VARCHAR(3) NOT NULL,
        departure_date DATE NOT NULL,
        departure_time TIME NOT NULL,
        arrival_time TIME NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        total_seats INTEGER NOT NULL,
        available_seats INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        CONSTRAINT valid_seats CHECK (available_seats >= 0 AND available_seats <= total_seats),
        CONSTRAINT valid_price CHECK (price > 0)
      );
    `);

    // Create index for common search queries
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_flights_search 
      ON flights(origin, destination, departure_date, price);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_flights_available_seats 
      ON flights(available_seats);
    `);

    // Create bookings table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id VARCHAR(36) PRIMARY KEY,
        flight_id VARCHAR(36) NOT NULL,
        passenger_name VARCHAR(255) NOT NULL,
        passenger_email VARCHAR(255) NOT NULL,
        seats_booked INTEGER NOT NULL,
        total_price DECIMAL(10, 2) NOT NULL,
        booking_status VARCHAR(20) DEFAULT 'confirmed',
        booking_reference VARCHAR(20) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        FOREIGN KEY (flight_id) REFERENCES flights(id) ON DELETE CASCADE,
        CONSTRAINT valid_seats_booked CHECK (seats_booked > 0),
        CONSTRAINT valid_total_price CHECK (total_price > 0)
      );
    `);

    // Create index for booking lookups
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_bookings_flight_id 
      ON bookings(flight_id);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_bookings_reference 
      ON bookings(booking_reference);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_bookings_email 
      ON bookings(passenger_email);
    `);

    console.log('Tables created successfully');
    console.log('Database setup complete!');

    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('Error setting up database:', error);
    try {
        await adminPool.end();
    } catch(e) {}
    process.exit(1);
  }
};

setupDatabase();

