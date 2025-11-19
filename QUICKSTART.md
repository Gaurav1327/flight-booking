# Quick Start Guide

Get up and running in 5 minutes!

## Prerequisites

- ✅ PostgreSQL installed and running
- ✅ Node.js (v16+) installed
- ✅ npm installed

## Setup (5 minutes)

### 1. Install Dependencies (1 min)
```bash
npm install
```

### 2. Configure Environment (30 sec)
The `.env` file should already exist. If not, copy from example:
```bash
cp .env.example .env
```

**Default credentials:**
- Database: `flight_booking`
- User: `postgres`
- Password: `postgres`
- Host: `localhost`
- Port: `5432`

### 3. Create Database (30 sec)
```bash
npm run db:setup
```

**Expected output:**
```
Creating database...
Database created successfully
Creating tables...
Tables created successfully
Database setup complete!
```

### 4. Seed Database (2 min)
```bash
npm run db:seed
```

**Expected output:**
```
Starting database seeding...
Generated 18900 flights
...
=== Database Seeding Complete ===
Total Flights: 18900
Unique Origins: 15
Unique Destinations: 15
Total Available Seats: ~850,000
Price Range: $50 - $1500
```

### 5. Run Tests (1 min)
```bash
npm test
```

**Expected output (initially):**
All tests should FAIL with "501 Not implemented" because you need to implement the logic!

```
Test Suites: 0 passed, 1 failed, 1 total
Tests:       0 passed, 24 failed, 24 total
```

---

## Your Task

Implement the flight booking logic to make all 24 tests pass!

### Files to Edit

You only need to edit ONE file:
```
src/controllers/flight.controller.ts
```

This file has:
- ✅ All imports already done
- ✅ Function signatures defined
- ✅ Extensive TODO comments
- ❌ Business logic (YOU IMPLEMENT THIS!)

### What to Implement

1. **searchFlights function** (~15 min)
   - Validate inputs
   - Query database
   - Find cheapest flight
   - Return results

2. **bookFlight function** (~30 min)
   - Validate inputs
   - Use transactions
   - Lock flight row (prevent race conditions!)
   - Check availability
   - Update seats
   - Create booking
   - Return result

---

## Testing Your Implementation

### Run All Tests
```bash
npm test
```

### Run Specific Test
```bash
npm test -- -t "TEST 1"
npm test -- -t "Should find cheapest"
```

### Run Concurrency Tests (Most Important!)
```bash
npm test -- -t "Concurrency"
```

### Watch Mode (Auto-run on changes)
```bash
npm run test:watch
```

---

## Testing the API Manually

### Start Server
```bash
npm run dev
```

Server starts on `http://localhost:3000`

### Search for Flights
```bash
curl "http://localhost:3000/api/v1/flights/search?origin=JFK&destination=LAX&departure_date=2025-12-01"
```

### Book a Flight
```bash
curl -X POST http://localhost:3000/api/v1/flights/book \
  -H "Content-Type: application/json" \
  -d '{
    "flight_id": "PASTE-FLIGHT-ID-HERE",
    "passenger_name": "John Doe",
    "passenger_email": "john@example.com",
    "seats_booked": 2
  }'
```

---

## Success Criteria

Your implementation is successful when:

✅ All 24 tests pass
✅ No overbooking occurs (tests 12-16)
✅ Concurrent requests handled correctly
✅ Database consistency maintained
✅ Proper error messages returned

---

## Need Help?

1. **Read the TODO comments** in `flight.controller.ts`
2. **Check IMPLEMENTATION_GUIDE.md** for step-by-step instructions
3. **Read README.md** for detailed requirements
4. **Think about race conditions** - this is the key challenge!

---

## Pro Tips

💡 **Start with search** - It's simpler and builds confidence

💡 **Test incrementally** - Don't implement everything then test

💡 **Focus on transactions** - The key to passing concurrency tests

💡 **Use `FOR UPDATE`** - This prevents race conditions

💡 **Always release connections** - Use try/finally blocks

💡 **Read error messages** - Tests tell you what's wrong

---

## Common First Mistakes

❌ **Not using transactions** - Will fail concurrency tests
❌ **Not using FOR UPDATE** - Will cause overbooking
❌ **Reading then updating separately** - Race condition!
❌ **Not releasing database clients** - Pool exhaustion
❌ **Weak validation** - Validation tests will fail

---

## Time Estimate

- ⏱️ Search endpoint: 15-20 minutes
- ⏱️ Basic booking: 20-30 minutes
- ⏱️ Fixing concurrency: 10-20 minutes
- ⏱️ Edge cases: 10-15 minutes

**Total: 55-85 minutes** (Perfect for interview!)

---

## Ready? Let's Go! 🚀

```bash
# Start implementing
code src/controllers/flight.controller.ts

# Keep tests running
npm run test:watch
```

Good luck! Remember: the interviewer wants to see your thought process, so think out loud!

