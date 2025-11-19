import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

export const createTestPool = (): Pool => {
  return new Pool({
    // host: process.env.DATABASE_HOST || 'localhost',
    // port: parseInt(process.env.DATABASE_PORT || '5432'),
    // database: process.env.DATABASE_NAME || 'flight_booking',
    // user: process.env.DATABASE_USER || 'postgres',
    // password: process.env.DATABASE_PASSWORD || 'postgres',
    max: 20, // Higher pool size for concurrent tests,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'flights', // Connect to default postgres database
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'pass',
  });
};

export const cleanupDatabase = async (pool: Pool): Promise<void> => {
  await pool.query('DELETE FROM bookings');
  await pool.query('DELETE FROM flights');
};

export const createTestFlight = async (pool: Pool, overrides: any = {}): Promise<any> => {
  const flight = {
    id: uuidv4(),
    flight_number: overrides.flight_number || 'TEST123',
    provider: overrides.provider || 'TestProvider',
    carrier: overrides.carrier || 'TestCarrier',
    origin: overrides.origin || 'JFK',
    destination: overrides.destination || 'LAX',
    departure_date: overrides.departure_date || '2025-12-01',
    departure_time: overrides.departure_time || '10:00:00',
    arrival_time: overrides.arrival_time || '13:00:00',
    price: overrides.price || 299.99,
    total_seats: overrides.total_seats || 100,
    available_seats: overrides.available_seats !== undefined ? overrides.available_seats : 100,
  };

  await pool.query(
    `INSERT INTO flights 
     (id, flight_number, provider, carrier, origin, destination, departure_date, 
      departure_time, arrival_time, price, total_seats, available_seats)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      flight.id,
      flight.flight_number,
      flight.provider,
      flight.carrier,
      flight.origin,
      flight.destination,
      flight.departure_date,
      flight.departure_time,
      flight.arrival_time,
      flight.price,
      flight.total_seats,
      flight.available_seats,
    ]
  );

  return flight;
};

export const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

