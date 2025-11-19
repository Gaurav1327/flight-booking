# Flight Booking API - Circle Interview Challenge

This is a practice repository for the Circle backend engineer interview challenge. The goal is to implement a robust flight booking API that can handle concurrent bookings, prevent overbooking, and maintain data integrity.

## Problem Statement

Implement an HTTP API for booking the cheapest flight given departure date, origin, and destination. The system must:

1. **Search for flights** - Find all available flights matching criteria and return the cheapest option
2. **Book flights** - Handle concurrent bookings with proper race condition handling
3. **Prevent overbooking** - Ensure no more seats are booked than available
4. **Handle concurrency** - Support 1000s of concurrent bookings gracefully

## Database Schema

### Flights Table
```sql
- id: VARCHAR(36) PRIMARY KEY
- flight_number: VARCHAR(20)
- provider: VARCHAR(100) (e.g., Expedia, Kayak)
- carrier: VARCHAR(100) (e.g., United, Delta)
- origin: VARCHAR(3) (airport code)
- destination: VARCHAR(3) (airport code)
- departure_date: DATE
- departure_time: TIME
- arrival_time: TIME
- price: DECIMAL(10, 2)
- total_seats: INTEGER
- available_seats: INTEGER
- created_at: TIMESTAMP
- updated_at: TIMESTAMP
```

### Bookings Table
```sql
- id: VARCHAR(36) PRIMARY KEY
- flight_id: VARCHAR(36) FOREIGN KEY
- passenger_name: VARCHAR(255)
- passenger_email: VARCHAR(255)
- seats_booked: INTEGER
- total_price: DECIMAL(10, 2)
- booking_status: VARCHAR(20)
- booking_reference: VARCHAR(20) UNIQUE
- created_at: TIMESTAMP
- updated_at: TIMESTAMP
```

## Setup Instructions

### Prerequisites
- Node.js (v16+)
- PostgreSQL (v13+)
- npm or yarn

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Database
Create a `.env` file in the root directory (copy from `.env.example`):

```bash
cp .env.example .env
```

Update the database credentials if needed:
```
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=flight_booking
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres
```

### 3. Setup Database
```bash
npm run db:setup
```

This will:
- Create the `flight_booking` database
- Create the `flights` and `bookings` tables
- Add necessary indexes

### 4. Seed Database
```bash
npm run db:seed
```

This will populate the database with:
- **18,900+ flights** across 90 days
- Multiple providers (Expedia, Kayak, Booking.com, Skyscanner, Google Flights)
- Multiple carriers (United, Delta, American, Southwest, etc.)
- 15 different airports (JFK, LAX, ORD, SFO, etc.)
- Varying seat availability (0-250 seats per flight)
- Price range: $50 - $1500

### 5. Run Tests
```bash
npm test
```

### 6. Start Development Server
```bash
npm run dev
```

## API Endpoints

### 1. Search Flights
**GET** `/api/v1/flights/search`

Query Parameters:
- `origin` (required): 3-letter airport code (e.g., JFK)
- `destination` (required): 3-letter airport code (e.g., LAX)
- `departure_date` (required): Date in YYYY-MM-DD format

**Example Request:**
```bash
curl "http://localhost:3000/api/v1/flights/search?origin=JFK&destination=LAX&departure_date=2025-12-01"
```

**Expected Response:**
```json
{
  "flights": [
    {
      "id": "uuid",
      "flight_number": "UA1234",
      "provider": "Expedia",
      "carrier": "United",
      "origin": "JFK",
      "destination": "LAX",
      "departure_date": "2025-12-01",
      "departure_time": "10:00:00",
      "arrival_time": "13:00:00",
      "price": 299.99,
      "available_seats": 50
    }
  ],
  "cheapest": {
    "id": "uuid",
    "flight_number": "DL5678",
    "price": 250.00,
    ...
  }
}
```

### 2. Book Flight
**POST** `/api/v1/flights/book`

Request Body:
```json
{
  "flight_id": "uuid",
  "passenger_name": "John Doe",
  "passenger_email": "john@example.com",
  "seats_booked": 2
}
```

**Expected Response:**
```json
{
  "success": true,
  "booking": {
    "id": "uuid",
    "flight_id": "uuid",
    "passenger_name": "John Doe",
    "passenger_email": "john@example.com",
    "seats_booked": 2,
    "total_price": 599.98,
    "booking_status": "confirmed",
    "booking_reference": "BKXYZ123",
    "created_at": "2025-11-18T10:00:00Z"
  }
}
```

## Implementation Requirements

### Core Logic to Implement

1. **Input Validation**
   - Validate all required fields
   - Check airport code format (3 letters, uppercase)
   - Validate date format and ensure not in the past
   - Validate email format
   - Validate seats_booked > 0

2. **Search Flights**
   - Query flights by origin, destination, and date
   - Filter out flights with 0 available seats
   - Order by price to find cheapest
   - Return both the list and the cheapest flight

3. **Book Flight (CRITICAL - Concurrency)**
   - Use database transactions (BEGIN/COMMIT/ROLLBACK)
   - Use `SELECT ... FOR UPDATE` to lock the flight row
   - Check if enough seats are available
   - Decrement available_seats atomically
   - Create booking record with unique reference
   - Handle race conditions properly
   - Return appropriate error codes:
     - 400: Bad request (validation error)
     - 404: Flight not found
     - 409: Not enough seats available
     - 500: Server error

### Key Challenges

#### 1. Race Conditions
When multiple users try to book the last few seats simultaneously, you must ensure:
- No overbooking occurs
- Transactions are properly isolated
- Row-level locking prevents conflicts

#### 2. Database Transactions
Proper transaction handling:
```typescript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  
  // Lock the flight row
  const flight = await client.query(
    'SELECT * FROM flights WHERE id = $1 FOR UPDATE',
    [flight_id]
  );
  
  // Check availability
  // Update seats
  // Create booking
  
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

#### 3. Connection Pool Management
- Handle pool exhaustion gracefully
- Release connections properly
- Set appropriate pool limits

## Test Suite

The test suite includes **24 comprehensive tests** covering:

### Basic Functionality (Tests 1-6)
- Finding cheapest flight
- Filtering out unavailable flights
- Input validation
- Date validation

### Booking Validation (Tests 7-11)
- Required field validation
- Email format validation
- Non-existent flight handling
- Seat count validation

### Concurrency Tests (Tests 12-16) ⚠️ CRITICAL
- Concurrent bookings for same flight
- Overbooking prevention
- High-volume requests (100+ concurrent)
- Varying seat counts
- Last seat race condition

### Performance & Pool (Tests 17-18)
- Database pool exhaustion
- Deadlock handling
- Long-running transactions

### Data Integrity (Tests 19-24)
- Referential integrity
- Unique booking references
- Large booking requests
- SQL injection prevention
- Transaction rollback
- Multi-flight concurrency

## Running Individual Tests

```bash
# Run all tests
npm test

# Run with watch mode
npm run test:watch

# Run specific test file
npm test -- flight.test.ts

# Run specific test
npm test -- -t "Should handle concurrent bookings"
```

## Tips for Implementation

1. **Start with Search**: Implement the search endpoint first as it's simpler
2. **Add Validation**: Add comprehensive input validation before business logic
3. **Test Incrementally**: Run tests frequently to catch issues early
4. **Focus on Concurrency**: The booking endpoint's concurrency handling is the most critical part
5. **Use Transactions**: Always use transactions for booking operations
6. **Lock Rows**: Use `FOR UPDATE` to prevent race conditions
7. **Handle Errors**: Return appropriate HTTP status codes
8. **Clean Up**: Always release database clients in finally blocks

## Common Pitfalls

❌ **Don't do this:**
- Reading available_seats and updating in separate queries
- Not using transactions
- Not locking rows during booking
- Assuming operations are atomic
- Ignoring error handling

✅ **Do this:**
- Use transactions for all booking operations
- Lock rows with `SELECT ... FOR UPDATE`
- Check availability after locking
- Handle all error cases
- Release connections properly

## Performance Expectations

Your implementation should handle:
- ✅ 100+ concurrent booking requests
- ✅ Zero overbookings
- ✅ Sub-second response times
- ✅ Proper error messages
- ✅ Database connection pool management

## Good Luck!

This challenge tests your ability to:
1. Work with existing codebases
2. Handle database transactions properly
3. Prevent race conditions
4. Write concurrent-safe code
5. Debug and fix issues under time pressure

Remember: The interviewer wants to see your thought process, so:
- Think out loud
- Ask clarifying questions
- Explain your approach
- Test incrementally
- Handle edge cases

---

**Time Limit**: Typically 60-90 minutes for the interview

**What Success Looks Like**: All 24 tests pass, especially the concurrency tests (12-16)

