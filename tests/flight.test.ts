import request from 'supertest';
import app from '../src/index';
import { createTestPool, cleanupDatabase, createTestFlight, sleep } from './setup';
import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';

describe('Flight Booking API - Comprehensive Test Suite', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await cleanupDatabase(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('Flight Search Endpoint', () => {
    test('TEST 1: Should find cheapest flight among multiple options', async () => {
      // Create multiple flights with different prices
      await createTestFlight(pool, { origin: 'JFK', destination: 'LAX', price: 500, flight_number: 'FL001' });
      await createTestFlight(pool, { origin: 'JFK', destination: 'LAX', price: 300, flight_number: 'FL002' }); // Cheapest
      await createTestFlight(pool, { origin: 'JFK', destination: 'LAX', price: 450, flight_number: 'FL003' });

      const response = await request(app)
        .get('/api/v1/flights/search')
        .query({ origin: 'JFK', destination: 'LAX', departure_date: '2025-12-01' });

      expect(response.status).toBe(200);
      expect(response.body.cheapest).toBeDefined();
      expect(response.body.cheapest.price).toBe('300.00');
      expect(response.body.flights).toHaveLength(3);
    });

    test('TEST 2: Should not return flights with zero available seats', async () => {
      await createTestFlight(pool, { origin: 'JFK', destination: 'LAX', available_seats: 0 });
      await createTestFlight(pool, { origin: 'JFK', destination: 'LAX', available_seats: 10 });

      const response = await request(app)
        .get('/api/v1/flights/search')
        .query({ origin: 'JFK', destination: 'LAX', departure_date: '2025-12-01' });

      expect(response.status).toBe(200);
      expect(response.body.flights).toHaveLength(1);
      expect(response.body.flights[0].available_seats).toBeGreaterThan(0);
    });

    test('TEST 3: Should validate required query parameters', async () => {
      const response = await request(app)
        .get('/api/v1/flights/search')
        .query({ origin: 'JFK' }); // Missing destination and date

      expect(response.status).toBe(400);
    });

    test('TEST 4: Should validate airport code format (3 letters)', async () => {
      const response = await request(app)
        .get('/api/v1/flights/search')
        .query({ origin: 'JFKX', destination: 'LAX', departure_date: '2025-12-01' });

      expect(response.status).toBe(400);
    });

    test('TEST 5: Should reject past dates', async () => {
      const response = await request(app)
        .get('/api/v1/flights/search')
        .query({ origin: 'JFK', destination: 'LAX', departure_date: '2020-01-01' });

      expect(response.status).toBe(400);
    });

    test('TEST 6: Should handle invalid date format', async () => {
      const response = await request(app)
        .get('/api/v1/flights/search')
        .query({ origin: 'JFK', destination: 'LAX', departure_date: 'invalid-date' });

      expect(response.status).toBe(400);
    });
  });

  describe('Flight Booking Endpoint - Basic Validation', () => {
    test('TEST 7: Should validate all required fields', async () => {
      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({ passenger_name: 'John Doe' }); // Missing other fields

      expect(response.status).toBe(400);
    });

    test('TEST 8: Should validate email format', async () => {
      const flight = await createTestFlight(pool);

      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'John Doe',
          passenger_email: 'invalid-email',
          seats_booked: 1,
        });

      expect(response.status).toBe(400);
    });

    test('TEST 9: Should reject booking for non-existent flight', async () => {
      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: uuidv4(),
          passenger_name: 'John Doe',
          passenger_email: 'john@example.com',
          seats_booked: 1,
        });

      expect(response.status).toBe(404);
    });

    test('TEST 10: Should reject negative or zero seats', async () => {
      const flight = await createTestFlight(pool);

      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'John Doe',
          passenger_email: 'john@example.com',
          seats_booked: 0,
        });

      expect(response.status).toBe(400);
    });

    test('TEST 11: Should reject booking more seats than available', async () => {
      const flight = await createTestFlight(pool, { available_seats: 5 });

      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'John Doe',
          passenger_email: 'john@example.com',
          seats_booked: 10,
        });

      expect(response.status).toBe(409);
    });
  });

  describe('Flight Booking - Concurrency and Race Conditions', () => {
    test('TEST 12: Should handle concurrent bookings for the same flight', async () => {
      const flight = await createTestFlight(pool, { available_seats: 10 });

      // Simulate 10 concurrent booking requests for 1 seat each
      const bookingPromises = Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post('/api/v1/flights/book')
          .send({
            flight_id: flight.id,
            passenger_name: `Passenger ${i}`,
            passenger_email: `passenger${i}@example.com`,
            seats_booked: 1,
          })
      );

      const results = await Promise.all(bookingPromises);
      
      // All 10 bookings should succeed
      const successful = results.filter(r => r.status === 200 || r.status === 201);
      expect(successful).toHaveLength(10);

      // Check that available seats is now 0
      const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(flightCheck.rows[0].available_seats).toBe(0);
    });

    test('TEST 13: Should prevent overbooking with concurrent requests', async () => {
      const flight = await createTestFlight(pool, { available_seats: 5 });

      // Simulate 20 concurrent booking requests for 1 seat each
      // Only 5 should succeed
      const bookingPromises = Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post('/api/v1/flights/book')
          .send({
            flight_id: flight.id,
            passenger_name: `Passenger ${i}`,
            passenger_email: `passenger${i}@example.com`,
            seats_booked: 1,
          })
      );

      const results = await Promise.all(bookingPromises);
      
      const successful = results.filter(r => r.status === 200 || r.status === 201);
      const failed = results.filter(r => r.status === 409); // Conflict - no seats available

      expect(successful).toHaveLength(5);
      expect(failed).toHaveLength(15);

      // Check that available seats is exactly 0
      const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(flightCheck.rows[0].available_seats).toBe(0);
    });

    test('TEST 14: Should handle high-volume concurrent bookings (100 requests)', async () => {
      const flight = await createTestFlight(pool, { available_seats: 50 });

      const bookingPromises = Array.from({ length: 100 }, (_, i) =>
        request(app)
          .post('/api/v1/flights/book')
          .send({
            flight_id: flight.id,
            passenger_name: `Passenger ${i}`,
            passenger_email: `passenger${i}@example.com`,
            seats_booked: 1,
          })
      );

      const results = await Promise.all(bookingPromises);
      
      const successful = results.filter(r => r.status === 200 || r.status === 201);
      expect(successful).toHaveLength(50);

      // Verify database consistency
      const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(flightCheck.rows[0].available_seats).toBe(0);

      const bookingCount = await pool.query('SELECT COUNT(*) FROM bookings WHERE flight_id = $1', [flight.id]);
      expect(parseInt(bookingCount.rows[0].count)).toBe(50);
    });

    test('TEST 15: Should handle concurrent bookings with varying seat counts', async () => {
      const flight = await createTestFlight(pool, { available_seats: 100 });

      // Mix of requests: some booking 1 seat, some booking 5 seats, some booking 10 seats
      const bookingPromises = [
        ...Array.from({ length: 10 }, (_, i) =>
          request(app)
            .post('/api/v1/flights/book')
            .send({
              flight_id: flight.id,
              passenger_name: `Passenger 1-Seat ${i}`,
              passenger_email: `passenger-1-${i}@example.com`,
              seats_booked: 1,
            })
        ),
        ...Array.from({ length: 10 }, (_, i) =>
          request(app)
            .post('/api/v1/flights/book')
            .send({
              flight_id: flight.id,
              passenger_name: `Passenger 5-Seat ${i}`,
              passenger_email: `passenger-5-${i}@example.com`,
              seats_booked: 5,
            })
        ),
        ...Array.from({ length: 10 }, (_, i) =>
          request(app)
            .post('/api/v1/flights/book')
            .send({
              flight_id: flight.id,
              passenger_name: `Passenger 10-Seat ${i}`,
              passenger_email: `passenger-10-${i}@example.com`,
              seats_booked: 10,
            })
        ),
      ];

      const results = await Promise.all(bookingPromises);
      const successful = results.filter(r => r.status === 200 || r.status === 201);

      // Calculate total seats booked
      const totalSeatsBooked = successful.reduce((acc, result) => {
        return acc + result.body.booking.seats_booked;
      }, 0);

      expect(totalSeatsBooked).toBeLessThanOrEqual(100);

      // Verify available seats
      const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(flightCheck.rows[0].available_seats).toBe(100 - totalSeatsBooked);
    });

    test('TEST 16: Should handle race condition - last seat scenario', async () => {
      const flight = await createTestFlight(pool, { available_seats: 1 });

      // 50 people trying to book the last seat
      const bookingPromises = Array.from({ length: 50 }, (_, i) =>
        request(app)
          .post('/api/v1/flights/book')
          .send({
            flight_id: flight.id,
            passenger_name: `Passenger ${i}`,
            passenger_email: `passenger${i}@example.com`,
            seats_booked: 1,
          })
      );

      const results = await Promise.all(bookingPromises);
      
      const successful = results.filter(r => r.status === 200 || r.status === 201);
      expect(successful).toHaveLength(1); // Only one should succeed

      const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(flightCheck.rows[0].available_seats).toBe(0);
    });
  });

  describe('Database Connection Pool and Performance', () => {
    test('TEST 17: Should handle database pool exhaustion gracefully', async () => {
      // Create multiple flights
      const flights = await Promise.all(
        Array.from({ length: 5 }, () => createTestFlight(pool, { available_seats: 20 }))
      );

      // Create more concurrent requests than pool size
      const bookingPromises = flights.flatMap(flight =>
        Array.from({ length: 25 }, (_, i) =>
          request(app)
            .post('/api/v1/flights/book')
            .send({
              flight_id: flight.id,
              passenger_name: `Passenger ${i}`,
              passenger_email: `passenger${i}-${flight.id}@example.com`,
              seats_booked: 1,
            })
        )
      );

      const results = await Promise.all(bookingPromises);
      
      // All should either succeed or fail gracefully (no crashes)
      results.forEach(result => {
        expect([200, 201, 409, 500, 503]).toContain(result.status);
      });
    });

    test('TEST 18: Should handle long-running transactions without deadlock', async () => {
      const flight = await createTestFlight(pool, { available_seats: 20 });

      // Simulate slow booking process
      const bookingPromises = Array.from({ length: 10 }, async (_, i) => {
        const result = await request(app)
          .post('/api/v1/flights/book')
          .send({
            flight_id: flight.id,
            passenger_name: `Passenger ${i}`,
            passenger_email: `passenger${i}@example.com`,
            seats_booked: 2,
          });
        return result;
      });

      const results = await Promise.all(bookingPromises);
      
      // Should not have any deadlock errors
      results.forEach(result => {
        expect(result.status).not.toBe(500); // No deadlock error
      });
    });
  });

  describe('Data Integrity and Edge Cases', () => {
    test('TEST 19: Should maintain referential integrity between bookings and flights', async () => {
      const flight = await createTestFlight(pool, { available_seats: 10 });

      await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'John Doe',
          passenger_email: 'john@example.com',
          seats_booked: 2,
        });

      // Check that booking references a valid flight
      const bookings = await pool.query(
        'SELECT b.*, f.id as flight_exists FROM bookings b JOIN flights f ON b.flight_id = f.id WHERE b.flight_id = $1',
        [flight.id]
      );

      expect(bookings.rows.length).toBeGreaterThan(0);
      expect(bookings.rows[0].flight_exists).toBeDefined();
    });

    test('TEST 20: Should generate unique booking references', async () => {
      const flight = await createTestFlight(pool, { available_seats: 100 });

      const bookingPromises = Array.from({ length: 50 }, (_, i) =>
        request(app)
          .post('/api/v1/flights/book')
          .send({
            flight_id: flight.id,
            passenger_name: `Passenger ${i}`,
            passenger_email: `passenger${i}@example.com`,
            seats_booked: 1,
          })
      );

      const results = await Promise.all(bookingPromises);
      const successful = results.filter(r => r.status === 200 || r.status === 201);

      const bookingReferences = successful.map(r => r.body.booking.booking_reference);
      const uniqueReferences = new Set(bookingReferences);

      expect(uniqueReferences.size).toBe(successful.length); // All should be unique
    });

    test('TEST 21: Should handle extremely large booking requests', async () => {
      const flight = await createTestFlight(pool, { available_seats: 200 });

      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'Group Booking',
          passenger_email: 'group@example.com',
          seats_booked: 150,
        });

      expect(response.status).toBe(200);

      const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(flightCheck.rows[0].available_seats).toBe(50);
    });

    test('TEST 22: Should handle SQL injection attempts safely', async () => {
      const flight = await createTestFlight(pool);

      const response = await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: "Robert'; DROP TABLE bookings; --",
          passenger_email: 'test@example.com',
          seats_booked: 1,
        });

      // Should either succeed or fail gracefully, but not cause SQL injection
      expect([200, 201, 400]).toContain(response.status);

      // Verify table still exists
      const tableCheck = await pool.query(
        "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'bookings')"
      );
      expect(tableCheck.rows[0].exists).toBe(true);
    });

    test('TEST 23: Should rollback transaction on partial failure', async () => {
      const flight = await createTestFlight(pool, { available_seats: 5 });

      // First booking should succeed
      await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'First Booking',
          passenger_email: 'first@example.com',
          seats_booked: 2,
        });

      // Get current available seats
      const beforeCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      const seatsBefore = beforeCheck.rows[0].available_seats;

      // Try to book more seats than available (should fail)
      await request(app)
        .post('/api/v1/flights/book')
        .send({
          flight_id: flight.id,
          passenger_name: 'Second Booking',
          passenger_email: 'second@example.com',
          seats_booked: 10,
        });

      // Available seats should remain unchanged after failed booking
      const afterCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
      expect(afterCheck.rows[0].available_seats).toBe(seatsBefore);
    });

    test('TEST 24: Should handle concurrent bookings across multiple flights', async () => {
      const flights = await Promise.all([
        createTestFlight(pool, { origin: 'JFK', destination: 'LAX', available_seats: 10 }),
        createTestFlight(pool, { origin: 'SFO', destination: 'SEA', available_seats: 10 }),
        createTestFlight(pool, { origin: 'ORD', destination: 'DEN', available_seats: 10 }),
      ]);

      const bookingPromises = flights.flatMap((flight, flightIdx) =>
        Array.from({ length: 15 }, (_, i) =>
          request(app)
            .post('/api/v1/flights/book')
            .send({
              flight_id: flight.id,
              passenger_name: `Passenger F${flightIdx}-${i}`,
              passenger_email: `passenger-f${flightIdx}-${i}@example.com`,
              seats_booked: 1,
            })
        )
      );

      const results = await Promise.all(bookingPromises);
      
      // Check each flight independently
      for (const flight of flights) {
        const flightResults = results.filter(r => 
          r.body.booking?.flight_id === flight.id || r.body.error
        );
        
        const flightCheck = await pool.query('SELECT available_seats FROM flights WHERE id = $1', [flight.id]);
        expect(flightCheck.rows[0].available_seats).toBe(0);
      }
    });
  });
});

