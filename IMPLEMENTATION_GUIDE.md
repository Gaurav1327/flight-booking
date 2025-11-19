# Implementation Guide - Step by Step

This guide provides a structured approach to implementing the Flight Booking API.

## Phase 1: Basic Search Functionality (15-20 minutes)

### Step 1.1: Implement Input Validation for Search

Open `src/controllers/flight.controller.ts` and implement validation in `searchFlights`:

```typescript
// Validate required parameters
if (!origin || !destination || !departure_date) {
  res.status(400).json({
    error: 'Missing required parameters',
    message: 'origin, destination, and departure_date are required',
  });
  return;
}

// Validate airport codes (3 letters, uppercase)
const airportCodeRegex = /^[A-Z]{3}$/;
if (!airportCodeRegex.test(origin) || !airportCodeRegex.test(destination)) {
  res.status(400).json({
    error: 'Invalid airport code',
    message: 'Airport codes must be 3 uppercase letters',
  });
  return;
}

// Validate date format (YYYY-MM-DD)
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
if (!dateRegex.test(departure_date)) {
  res.status(400).json({
    error: 'Invalid date format',
    message: 'Date must be in YYYY-MM-DD format',
  });
  return;
}

// Check if date is not in the past
const searchDate = new Date(departure_date);
const today = new Date();
today.setHours(0, 0, 0, 0);
if (searchDate < today) {
  res.status(400).json({
    error: 'Invalid date',
    message: 'Departure date cannot be in the past',
  });
  return;
}
```

### Step 1.2: Query Database for Flights

```typescript
const pool = getPool();

const query = `
  SELECT * FROM flights
  WHERE origin = $1
    AND destination = $2
    AND departure_date = $3
    AND available_seats > 0
  ORDER BY price ASC
`;

const result = await pool.query(query, [origin, destination, departure_date]);
const flights = result.rows;
```

### Step 1.3: Find Cheapest Flight and Return Response

```typescript
const cheapest = flights.length > 0 ? flights[0] : null;

res.status(200).json({
  flights,
  cheapest,
});
```

### Test Phase 1
Run tests 1-6 to verify search functionality:
```bash
npm test -- -t "Flight Search"
```

---

## Phase 2: Basic Booking Validation (10-15 minutes)

### Step 2.1: Implement Input Validation for Booking

```typescript
// Validate required fields
if (!flight_id || !passenger_name || !passenger_email || !seats_booked) {
  res.status(400).json({
    error: 'Missing required fields',
    message: 'flight_id, passenger_name, passenger_email, and seats_booked are required',
  });
  return;
}

// Validate email format
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!emailRegex.test(passenger_email)) {
  res.status(400).json({
    error: 'Invalid email format',
    message: 'Please provide a valid email address',
  });
  return;
}

// Validate seats_booked
if (typeof seats_booked !== 'number' || seats_booked <= 0 || !Number.isInteger(seats_booked)) {
  res.status(400).json({
    error: 'Invalid seats_booked',
    message: 'seats_booked must be a positive integer',
  });
  return;
}

// Validate passenger_name
if (typeof passenger_name !== 'string' || passenger_name.trim().length === 0) {
  res.status(400).json({
    error: 'Invalid passenger_name',
    message: 'passenger_name cannot be empty',
  });
  return;
}
```

### Test Phase 2
Run tests 7-11:
```bash
npm test -- -t "Basic Validation"
```

---

## Phase 3: Basic Booking Logic (15-20 minutes)

### Step 3.1: Set Up Transaction

```typescript
const pool = getPool();
const client = await pool.connect();

try {
  await client.query('BEGIN');
  
  // Business logic here
  
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

### Step 3.2: Check Flight Exists and Lock Row

```typescript
// Lock the flight row to prevent race conditions
const flightQuery = `
  SELECT * FROM flights
  WHERE id = $1
  FOR UPDATE
`;

const flightResult = await client.query(flightQuery, [flight_id]);

if (flightResult.rows.length === 0) {
  await client.query('ROLLBACK');
  res.status(404).json({
    error: 'Flight not found',
    message: 'The specified flight does not exist',
  });
  return;
}

const flight = flightResult.rows[0];
```

### Step 3.3: Check Seat Availability

```typescript
if (flight.available_seats < seats_booked) {
  await client.query('ROLLBACK');
  res.status(409).json({
    error: 'Not enough seats available',
    message: `Only ${flight.available_seats} seats available`,
  });
  return;
}
```

### Step 3.4: Update Available Seats

```typescript
const updateQuery = `
  UPDATE flights
  SET available_seats = available_seats - $1,
      updated_at = NOW()
  WHERE id = $2
`;

await client.query(updateQuery, [seats_booked, flight_id]);
```

### Step 3.5: Create Booking Record

```typescript
import { v4 as uuidv4 } from 'uuid';

const bookingId = uuidv4();
const bookingReference = `BK${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
const totalPrice = flight.price * seats_booked;

const insertQuery = `
  INSERT INTO bookings
  (id, flight_id, passenger_name, passenger_email, seats_booked, total_price, booking_status, booking_reference)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
  RETURNING *
`;

const bookingResult = await client.query(insertQuery, [
  bookingId,
  flight_id,
  passenger_name,
  passenger_email,
  seats_booked,
  totalPrice,
  'confirmed',
  bookingReference,
]);

const booking = bookingResult.rows[0];
```

### Step 3.6: Commit and Return Response

```typescript
await client.query('COMMIT');

res.status(200).json({
  success: true,
  booking,
});
```

### Test Phase 3
Run all tests:
```bash
npm test
```

---

## Phase 4: Concurrency Handling (CRITICAL!)

The implementation from Phase 3 should already handle concurrency correctly because:

1. ✅ **Transaction Isolation**: Using `BEGIN/COMMIT/ROLLBACK`
2. ✅ **Row-Level Locking**: Using `SELECT ... FOR UPDATE`
3. ✅ **Atomic Updates**: Using `available_seats = available_seats - $1`
4. ✅ **Proper Error Handling**: Rollback on any error

### Key Points:

**Why `FOR UPDATE` is Critical:**
- Locks the flight row until transaction completes
- Prevents other transactions from reading stale data
- Forces concurrent requests to wait in queue

**Why Transactions are Critical:**
- Ensures atomicity (all operations succeed or all fail)
- Prevents partial updates
- Maintains data consistency

**Common Mistakes to Avoid:**

❌ **Bad - Race Condition:**
```typescript
// DON'T DO THIS!
const flight = await pool.query('SELECT * FROM flights WHERE id = $1', [id]);
if (flight.available_seats >= seats) {
  await pool.query('UPDATE flights SET available_seats = available_seats - $1', [seats]);
}
// Problem: Two requests can read the same available_seats value simultaneously
```

✅ **Good - Atomic with Lock:**
```typescript
// DO THIS!
await client.query('BEGIN');
const flight = await client.query('SELECT * FROM flights WHERE id = $1 FOR UPDATE', [id]);
if (flight.available_seats >= seats) {
  await client.query('UPDATE flights SET available_seats = available_seats - $1', [seats]);
}
await client.query('COMMIT');
```

### Test Phase 4 - The Critical Tests
```bash
npm test -- -t "Concurrency"
```

These tests (12-16) are the most important. They verify:
- No overbooking with 100+ concurrent requests
- Last seat scenario (50 people trying to book 1 seat)
- Varying seat counts
- Database consistency

---

## Phase 5: Error Handling & Edge Cases

### Handle Database Errors

```typescript
} catch (error: any) {
  await client.query('ROLLBACK');
  
  // Log error for debugging
  console.error('Error booking flight:', error);
  
  // Return appropriate response
  if (error.code === '23505') { // Unique constraint violation
    res.status(409).json({
      error: 'Booking reference conflict',
      message: 'Please try again',
    });
  } else {
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while booking the flight',
    });
  }
} finally {
  client.release(); // Always release the client!
}
```

### Handle Connection Pool Exhaustion

Already handled by pg library, but you can add timeouts:

```typescript
// In database.ts
connectionTimeoutMillis: 2000,
```

---

## Testing Strategy

### 1. Run Tests Incrementally
```bash
# After each phase
npm test
```

### 2. Focus on Critical Tests
The concurrency tests (12-16) are what the interviewer cares about most:
```bash
npm test -- -t "TEST 13"  # Overbooking prevention
npm test -- -t "TEST 14"  # High volume
npm test -- -t "TEST 16"  # Last seat race
```

### 3. Debug Failures
```bash
# Run single test with full output
npm test -- -t "TEST 12" --verbose
```

---

## Time Management Tips

**For 60-minute interview:**
- 0-5 min: Review code structure, ask questions
- 5-20 min: Implement search (Phase 1)
- 20-35 min: Implement basic booking (Phase 2-3)
- 35-50 min: Test and fix concurrency issues
- 50-60 min: Handle edge cases and cleanup

**For 90-minute interview:**
- Add 15 min buffer for questions and discussion
- Add 15 min for additional edge cases

---

## Debugging Tips

### Check Database State
```bash
# Connect to database
psql -U postgres -d flight_booking

# Check flight seats
SELECT id, flight_number, available_seats, total_seats FROM flights WHERE id = 'xxx';

# Check bookings
SELECT COUNT(*), SUM(seats_booked) FROM bookings WHERE flight_id = 'xxx';

# Verify consistency
SELECT 
  f.id,
  f.total_seats,
  f.available_seats,
  COUNT(b.id) as booking_count,
  COALESCE(SUM(b.seats_booked), 0) as total_booked,
  f.total_seats - COALESCE(SUM(b.seats_booked), 0) as expected_available
FROM flights f
LEFT JOIN bookings b ON f.id = b.flight_id
GROUP BY f.id;
```

### Common Issues

**Issue: Tests timing out**
- Increase Jest timeout in test file
- Check for deadlocks in database

**Issue: Overbooking occurring**
- Verify using `FOR UPDATE`
- Verify using transactions
- Check atomic update query

**Issue: Database pool exhausted**
- Ensure `client.release()` in finally block
- Check pool configuration
- Verify no hanging transactions

---

## What Interviewers Look For

1. ✅ **Understanding of concurrency** - Do you know about race conditions?
2. ✅ **Proper transaction usage** - Do you use BEGIN/COMMIT/ROLLBACK?
3. ✅ **Row locking knowledge** - Do you know when to use FOR UPDATE?
4. ✅ **Error handling** - Do you handle all error cases?
5. ✅ **Code organization** - Is your code clean and readable?
6. ✅ **Testing approach** - Do you test incrementally?
7. ✅ **Communication** - Do you explain your thought process?

---

## Final Checklist

Before submitting/finishing:

- [ ] All 24 tests pass
- [ ] No overbooking in any scenario
- [ ] Proper error messages returned
- [ ] Database connections released properly
- [ ] Transactions committed/rolled back correctly
- [ ] Input validation complete
- [ ] Code is clean and commented
- [ ] No TODO comments left unaddressed

Good luck! 🚀

