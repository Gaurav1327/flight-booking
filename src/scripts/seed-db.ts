import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

dotenv.config();

const providers = ['Expedia', 'Kayak', 'Booking.com', 'Skyscanner', 'Google Flights'];
const carriers = ['United', 'Delta', 'American', 'Southwest', 'JetBlue', 'Alaska', 'Spirit', 'Frontier'];
const airports = ['JFK', 'LAX', 'ORD', 'DFW', 'DEN', 'SFO', 'SEA', 'LAS', 'MCO', 'MIA', 'ATL', 'BOS', 'PHX', 'IAH', 'EWR'];

const generateFlightNumber = (carrier: string): string => {
  return `${carrier.substring(0, 2).toUpperCase()}${Math.floor(Math.random() * 9000) + 1000}`;
};

const generateTime = (): string => {
  const hour = Math.floor(Math.random() * 24);
  const minute = Math.floor(Math.random() * 60);
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00`;
};

const generatePrice = (): number => {
  // Generate prices between $50 and $1500
  return Math.floor(Math.random() * 1450) + 50;
};

const generateSeats = (): { total: number; available: number } => {
  const total = [50, 100, 150, 180, 200, 250][Math.floor(Math.random() * 6)];
  // Most flights will have some seats available, but some might be full or nearly full
  const bookedPercentage = Math.random();
  let available: number;
  
  if (bookedPercentage < 0.1) {
    // 10% of flights are nearly full (0-5 seats)
    available = Math.floor(Math.random() * 6);
  } else if (bookedPercentage < 0.2) {
    // 10% of flights are full
    available = 0;
  } else {
    // 80% of flights have decent availability
    available = Math.floor(total * (0.2 + Math.random() * 0.6));
  }
  
  return { total, available: Math.min(available, total) };
};

const seedDatabase = async () => {
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'flights', // Connect to default postgres database
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'pass',
  });

  try {
    console.log('Starting database seeding...');

    // Clear existing data
    await pool.query('DELETE FROM bookings');
    await pool.query('DELETE FROM flights');
    console.log('Cleared existing data');

    // Generate flights for the next 90 days
    const flights = [];
    const today = new Date();
    
    for (let dayOffset = 0; dayOffset < 90; dayOffset++) {
      const date = new Date(today);
      date.setDate(date.getDate() + dayOffset);
      const dateStr = date.toISOString().split('T')[0];

      // Generate flights for different route combinations
      for (let i = 0; i < airports.length; i++) {
        for (let j = 0; j < airports.length; j++) {
          if (i === j) continue;

          const origin = airports[i];
          const destination = airports[j];

          // Create 2-5 flights per route per day from different providers
          const flightsPerRoute = Math.floor(Math.random() * 4) + 2;

          for (let k = 0; k < flightsPerRoute; k++) {
            const provider = providers[Math.floor(Math.random() * providers.length)];
            const carrier = carriers[Math.floor(Math.random() * carriers.length)];
            const seats = generateSeats();
            
            flights.push({
              id: uuidv4(),
              flight_number: generateFlightNumber(carrier),
              provider,
              carrier,
              origin,
              destination,
              departure_date: dateStr,
              departure_time: generateTime(),
              arrival_time: generateTime(),
              price: generatePrice(),
              total_seats: seats.total,
              available_seats: seats.available,
            });
          }
        }
      }
    }

    console.log(`Generated ${flights.length} flights`);

    // Insert flights in batches
    const batchSize = 1000;
    for (let i = 0; i < flights.length; i += batchSize) {
      const batch = flights.slice(i, i + batchSize);
      
      const values = batch.map((f, idx) => {
        const offset = idx * 12;
        return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12})`;
      }).join(', ');

      const params = batch.flatMap(f => [
        f.id,
        f.flight_number,
        f.provider,
        f.carrier,
        f.origin,
        f.destination,
        f.departure_date,
        f.departure_time,
        f.arrival_time,
        f.price,
        f.total_seats,
        f.available_seats,
      ]);

      await pool.query(
        `INSERT INTO flights 
         (id, flight_number, provider, carrier, origin, destination, departure_date, 
          departure_time, arrival_time, price, total_seats, available_seats)
         VALUES ${values}`,
        params
      );

      console.log(`Inserted batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(flights.length / batchSize)}`);
    }

    // Create some sample bookings (for testing purposes)
    console.log('Creating sample bookings...');
    const sampleFlights = await pool.query('SELECT id, price FROM flights WHERE available_seats > 0 LIMIT 100');
    
    for (const flight of sampleFlights.rows.slice(0, 20)) {
      const booking = {
        id: uuidv4(),
        flight_id: flight.id,
        passenger_name: `Test Passenger ${Math.floor(Math.random() * 1000)}`,
        passenger_email: `passenger${Math.floor(Math.random() * 1000)}@test.com`,
        seats_booked: Math.floor(Math.random() * 3) + 1,
        total_price: flight.price,
        booking_status: 'confirmed',
        booking_reference: `BK${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
      };

      await pool.query(
        `INSERT INTO bookings 
         (id, flight_id, passenger_name, passenger_email, seats_booked, total_price, booking_status, booking_reference)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [booking.id, booking.flight_id, booking.passenger_name, booking.passenger_email, 
         booking.seats_booked, booking.total_price, booking.booking_status, booking.booking_reference]
      );
    }

    // Print statistics
    const flightStats = await pool.query(`
      SELECT 
        COUNT(*) as total_flights,
        COUNT(DISTINCT origin) as unique_origins,
        COUNT(DISTINCT destination) as unique_destinations,
        SUM(available_seats) as total_available_seats,
        MIN(price) as min_price,
        MAX(price) as max_price
      FROM flights
    `);

    console.log('\n=== Database Seeding Complete ===');
    console.log(`Total Flights: ${flightStats.rows[0].total_flights}`);
    console.log(`Unique Origins: ${flightStats.rows[0].unique_origins}`);
    console.log(`Unique Destinations: ${flightStats.rows[0].unique_destinations}`);
    console.log(`Total Available Seats: ${flightStats.rows[0].total_available_seats}`);
    console.log(`Price Range: $${flightStats.rows[0].min_price} - $${flightStats.rows[0].max_price}`);
    console.log('=================================\n');

    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    await pool.end();
    process.exit(1);
  }
};

seedDatabase();

