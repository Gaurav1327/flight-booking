# Project Summary - Flight Booking API Interview Practice

## 🎯 What Has Been Set Up

This is a **complete, production-grade practice environment** for your Circle interview. Everything is ready - you just need to implement the business logic!

---

## 📦 What's Included

### 1. Database Layer ✅
- **PostgreSQL schema** with flights and bookings tables
- **Proper indexes** for performance (origin, destination, date, price)
- **Connection pooling** with configurable limits
- **Seed script** generating 18,900+ realistic flights
  - 15 airports (JFK, LAX, SFO, ORD, etc.)
  - 5 providers (Expedia, Kayak, etc.)
  - 8 carriers (United, Delta, etc.)
  - 90 days of flight data
  - Prices: $50-$1,500
  - Varying availability (0-250 seats)

### 2. API Layer ✅
- **Express server** with TypeScript
- **Two routes**:
  - `GET /api/v1/flights/search` - Search for cheapest flight
  - `POST /api/v1/flights/book` - Book a flight
- **Health check** endpoint for testing
- **Error handling** middleware structure
- **Request validation** structure (you complete it)

### 3. Test Suite ✅ - THE HEART OF THIS CHALLENGE
**24 comprehensive tests** covering:

#### Search Tests (1-6)
- Finding cheapest flight
- Filtering unavailable flights
- Input validation
- Date validation

#### Booking Validation (7-11)
- Required field validation
- Email format validation
- Flight existence checks
- Seat availability checks

#### **Concurrency Tests (12-16) ⚠️ CRITICAL**
- **TEST 12**: 10 concurrent bookings for 10 seats
- **TEST 13**: 20 concurrent bookings for 5 seats (prevent overbooking!)
- **TEST 14**: 100 concurrent bookings for 50 seats
- **TEST 15**: Varying seat counts with concurrency
- **TEST 16**: 50 people racing for 1 last seat

#### Performance Tests (17-18)
- Connection pool exhaustion handling
- Deadlock prevention
- Transaction performance

#### Data Integrity Tests (19-24)
- Foreign key constraints
- Unique booking references
- SQL injection prevention
- Transaction rollback verification
- Large booking handling
- Multi-flight concurrency

### 4. Documentation ✅
Comprehensive guides:
- **START_HERE.md** - Overview and quick orientation
- **QUICKSTART.md** - 5-minute setup guide
- **README.md** - Full API specification
- **IMPLEMENTATION_GUIDE.md** - Step-by-step implementation
- **TEST_DESCRIPTIONS.md** - Detailed test explanations
- **INTERVIEW_PREP.md** - Interview strategy and tips
- **TROUBLESHOOTING.md** - Common issues and solutions

### 5. Boilerplate Code ✅
File: `src/controllers/flight.controller.ts`
- Function signatures defined
- Extensive TODO comments
- Import statements ready
- Error handling structure
- **Zero business logic** (you implement this!)

---

## 🎓 What You Need to Implement

### Function 1: `searchFlights`
**Difficulty**: ⭐⭐ Medium  
**Time**: ~15-20 minutes

**Requirements**:
1. Validate query parameters (origin, destination, departure_date)
2. Validate airport codes (3 letters, uppercase)
3. Validate date format (YYYY-MM-DD)
4. Reject past dates
5. Query flights from database
6. Filter flights with available_seats > 0
7. Find cheapest flight
8. Return both flights array and cheapest flight

### Function 2: `bookFlight` ⚠️ THE CRITICAL ONE
**Difficulty**: ⭐⭐⭐⭐⭐ Very Hard  
**Time**: ~40-50 minutes

**Requirements**:
1. Validate all inputs (flight_id, passenger details, seats)
2. **Start database transaction** (BEGIN)
3. **Lock flight row** (SELECT ... FOR UPDATE) ← CRITICAL!
4. Check flight exists
5. Check sufficient seats available
6. Update available_seats atomically
7. Create booking record with unique reference
8. Calculate total price
9. **Commit transaction**
10. Handle errors and **rollback** if needed
11. **Always release connection** (even on error)
12. **Prevent race conditions** with proper locking

**The Challenge**: Handle 1000s of concurrent bookings without overbooking!

---

## 🔑 Key Concepts You'll Use

### 1. Database Transactions
```typescript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  // Your work here
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release(); // ← ALWAYS!
}
```

### 2. Row-Level Locking
```sql
SELECT * FROM flights WHERE id = $1 FOR UPDATE
```
- Locks the row until transaction completes
- Prevents other transactions from reading/modifying
- Essential for preventing race conditions

### 3. Atomic Updates
```sql
UPDATE flights SET available_seats = available_seats - $1
```
- Updates happen atomically
- No race condition in the subtraction itself

### 4. Connection Pool Management
- Always get client from pool for transactions
- Always release in finally block
- Handle pool exhaustion gracefully

---

## 📊 Success Metrics

### Minimum Success (Pass Interview)
- ✅ Tests 1-11 pass (search + validation)
- ✅ Basic booking logic works
- ✅ Shows understanding of concurrency
- ✅ Clean, readable code

### Strong Performance (Strong Pass)
- ✅ Tests 1-16 pass (including all concurrency tests!)
- ✅ Proper transaction handling
- ✅ Good error handling
- ✅ Completed in < 75 minutes

### Exceptional Performance (Standout)
- ✅ All 24 tests pass
- ✅ Clean, maintainable code
- ✅ Fast debugging when issues arise
- ✅ Excellent communication throughout
- ✅ Completed in < 60 minutes

---

## 🎯 The Core Challenge: Race Conditions

### The Scenario
```
Flight has 5 seats available
20 people try to book 1 seat simultaneously

Expected:
- 5 bookings succeed (200 OK)
- 15 bookings fail (409 Conflict - sold out)
- Database shows exactly 5 bookings
- Available seats = 0

If you get 6 or 7 successes = OVERBOOKING = FAILED INTERVIEW
```

### Why It's Hard
```typescript
// This code has a race condition:
const flight = await query('SELECT * FROM flights WHERE id = ?');
// ← PROBLEM: Between this line and next line,
//   another request could check the same value!
if (flight.available_seats >= seats) {
  await query('UPDATE ...');
  // ← Too late! Another booking might have happened
}
```

### The Solution
```typescript
// Use transaction + row lock
await client.query('BEGIN');
const flight = await client.query(
  'SELECT * FROM flights WHERE id = $1 FOR UPDATE', // ← Lock!
  [id]
);
// ← Now we have exclusive access to this row
if (flight.rows[0].available_seats >= seats) {
  await client.query('UPDATE ...');
}
await client.query('COMMIT'); // ← Release lock
```

---

## 🚀 Getting Started

### 1. Initial Setup (5 minutes)
```bash
cd /Users/gauravdhalla/Desktop/playground/booking-flight
npm install
npm run db:setup
npm run db:seed
npm test  # All should fail with "501 Not implemented"
```

### 2. Read Documentation (15 minutes)
Priority order:
1. **IMPLEMENTATION_GUIDE.md** ← Start here!
2. **TEST_DESCRIPTIONS.md** ← Understand what tests check
3. **README.md** ← Full requirements
4. **INTERVIEW_PREP.md** ← Interview tips

### 3. Start Implementing (60-90 minutes)
```bash
# Open the file you'll edit
code src/controllers/flight.controller.ts

# Run tests in watch mode
npm run test:watch

# Start implementing!
```

### 4. Test Incrementally
```bash
# After implementing search
npm test -- -t "Search"

# After basic booking
npm test -- -t "Validation"

# After adding concurrency handling
npm test -- -t "Concurrency"

# Final check
npm test
```

---

## 📁 File Structure

```
booking-flight/
├── 📄 START_HERE.md              ← Read this first
├── 📄 IMPLEMENTATION_GUIDE.md    ← Your roadmap
├── 📄 TEST_DESCRIPTIONS.md       ← Test details
├── 📄 INTERVIEW_PREP.md          ← Interview tips
├── 📄 TROUBLESHOOTING.md         ← When things break
├── 📄 README.md                  ← Full spec
├── 📄 QUICKSTART.md              ← 5-min setup
│
├── src/
│   ├── controllers/
│   │   └── flight.controller.ts  ← 👈 YOU EDIT THIS FILE
│   ├── routes/
│   │   ├── flight.route.ts       ← ✅ Already done
│   │   └── health.route.ts       ← ✅ Already done
│   ├── config/
│   │   └── database.ts           ← ✅ Already done
│   ├── types/
│   │   └── flight.types.ts       ← ✅ Already done
│   └── scripts/
│       ├── setup-db.ts           ← ✅ Already done
│       └── seed-db.ts            ← ✅ Already done
│
├── tests/
│   ├── flight.test.ts            ← 24 tests
│   └── setup.ts                  ← Test utilities
│
└── package.json                  ← Dependencies configured
```

---

## 🛠️ Available Commands

```bash
# Development
npm run dev              # Start development server
npm test                # Run all tests
npm run test:watch      # Run tests in watch mode

# Database
npm run db:setup        # Create database and tables
npm run db:seed         # Seed with test data

# Testing
npm test -- -t "TEST 13"           # Run specific test
npm test -- -t "Concurrency"       # Run test category
npm test -- --verbose              # Verbose output
npm test -- --coverage             # Coverage report

# Debugging
psql -U postgres -d flight_booking  # Connect to database
./verify-setup.sh                   # Verify setup
```

---

## 💪 Why This Setup is Excellent Practice

1. **Realistic Interview Environment**
   - Same format as actual Circle interview
   - Time pressure simulation
   - Real-world problem

2. **Comprehensive Test Coverage**
   - 24 tests covering everything
   - Edge cases included
   - Concurrency scenarios

3. **Production-Grade Setup**
   - Proper database schema
   - Connection pooling
   - Error handling patterns

4. **Excellent Documentation**
   - Step-by-step guides
   - Detailed explanations
   - Troubleshooting help

5. **Senior-Level Challenge**
   - Not trivial
   - Tests real skills
   - Reveals understanding gaps

---

## 🎓 Skills You'll Master

After completing this, you'll be proficient in:

✅ **Database Transactions**
- BEGIN/COMMIT/ROLLBACK
- Transaction isolation
- Error handling

✅ **Concurrency Control**
- Row-level locking
- Race condition prevention
- Deadlock avoidance

✅ **PostgreSQL**
- Query optimization
- Indexes usage
- Connection pooling

✅ **Error Handling**
- Proper status codes
- Transaction rollback
- Resource cleanup

✅ **Testing**
- Test-driven debugging
- Incremental testing
- Concurrency testing

✅ **System Design**
- Preventing overbooking
- Handling high load
- Data consistency

---

## ⏱️ Recommended Practice Schedule

### First Attempt (Learn)
- **Time**: No limit
- **Goal**: Get all tests passing
- **Focus**: Understanding concepts
- **Use**: IMPLEMENTATION_GUIDE.md heavily

### Second Attempt (Practice)
- **Time**: 90 minutes
- **Goal**: Implement from memory
- **Focus**: Speed and accuracy
- **Use**: Minimal documentation reference

### Third Attempt (Interview Ready)
- **Time**: 60 minutes
- **Goal**: Complete like in real interview
- **Focus**: Time management + communication
- **Practice**: Explaining out loud

---

## 🎯 Interview Day Strategy

1. **Ask questions** (2 min)
2. **Verify setup** (3 min)
3. **Implement search** (15 min)
4. **Implement booking** (25 min)
5. **Fix concurrency** (15 min)
6. **Final testing** (5 min)

**Total**: 65 minutes (leaving 25 min buffer for 90-min interview)

---

## 📞 Final Checklist

Before your interview:

- [ ] Can set up database in < 5 minutes
- [ ] Understand transaction pattern
- [ ] Know when to use FOR UPDATE
- [ ] Can explain race conditions
- [ ] Have completed implementation at least twice
- [ ] All 24 tests pass on your last attempt
- [ ] Can debug failed tests quickly
- [ ] Comfortable with PostgreSQL basics

---

## 🎊 You're Ready When...

✅ You can explain why FOR UPDATE is needed
✅ You can implement booking in < 30 minutes
✅ You can debug overbooking issues quickly
✅ All 24 tests pass consistently
✅ You understand every line you wrote
✅ You can explain your approach clearly

---

## 🚀 Let's Begin!

```bash
# Start here
cat START_HERE.md

# Then read implementation guide
cat IMPLEMENTATION_GUIDE.md

# Open your editor
code src/controllers/flight.controller.ts

# Run tests
npm run test:watch
```

**You've got this! The setup is done, the tests are ready, now show what you can do! 🎯**

---

*This is senior-level work. Take your time to understand it deeply. The concepts you learn here apply to any high-concurrency system.*

