# 🎯 START HERE - Circle Interview Practice

This repository is your **complete practice environment** for the Circle Backend Engineer interview.

## 📋 What You Have

✅ **Working codebase** with database, routes, and API structure
✅ **18,900+ seeded flights** across 90 days, 15 airports, multiple carriers
✅ **24 comprehensive tests** covering all edge cases and concurrency scenarios
✅ **Detailed documentation** with step-by-step guides
✅ **Boilerplate code** with extensive TODO comments
✅ **Zero business logic** - you implement everything!

## 🚀 Quick Start (5 minutes)

```bash
# 1. Install dependencies (1 min)
npm install

# 2. Create database and tables (30 sec)
npm run db:setup

# 3. Seed with test data (2 min)
npm run db:seed

# 4. Run tests - they should all FAIL (1 min)
npm test
```

**Expected result**: All 24 tests fail with "501 Not implemented"

That's normal! Your job is to make them pass.

## 📚 Documentation Guide

### For Quick Setup
→ **QUICKSTART.md** - Get running in 5 minutes

### For Understanding Requirements  
→ **README.md** - Full API specification and requirements

### For Implementation
→ **IMPLEMENTATION_GUIDE.md** - Step-by-step implementation (MOST IMPORTANT!)

### For Understanding Tests
→ **TEST_DESCRIPTIONS.md** - Detailed explanation of all 24 tests

### For Interview Day
→ **INTERVIEW_PREP.md** - Interview strategy and time management

### When Things Break
→ **TROUBLESHOOTING.md** - Solutions to common issues

## 🎓 What You're Implementing

### API Endpoint 1: Search Flights
```
GET /api/v1/flights/search?origin=JFK&destination=LAX&departure_date=2025-12-01
```

**Your Task**:
- Validate inputs (airport codes, date format, not in past)
- Query database for matching flights
- Return all flights + the cheapest one
- Filter out flights with 0 seats

**Difficulty**: ⭐⭐ Medium

### API Endpoint 2: Book Flight (THE CRITICAL ONE!)
```
POST /api/v1/flights/book
{
  "flight_id": "uuid",
  "passenger_name": "John Doe",
  "passenger_email": "john@example.com",
  "seats_booked": 2
}
```

**Your Task**:
- Validate all inputs
- **Use transactions** (BEGIN/COMMIT/ROLLBACK)
- **Lock the flight row** (SELECT ... FOR UPDATE)
- Check seat availability
- Update seats atomically
- Create booking record
- **Handle concurrency correctly** ⚠️

**Difficulty**: ⭐⭐⭐⭐⭐ Very Hard (This is what they're testing!)

## 🎯 The Challenge

### The Core Problem: Race Conditions

Imagine this scenario:
- Flight has **1 seat** left
- **50 people** try to book simultaneously
- **Only 1 should succeed**
- **49 should get "sold out" error**
- **Overbooking = FAILURE**

Your implementation must handle this perfectly!

### How to Solve It

```typescript
// ❌ WRONG - Race condition!
const flight = await pool.query('SELECT * FROM flights WHERE id = $1', [id]);
if (flight.available_seats > 0) {
  await pool.query('UPDATE flights SET available_seats = available_seats - 1');
}

// ✅ CORRECT - Uses transaction + lock
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const flight = await client.query(
    'SELECT * FROM flights WHERE id = $1 FOR UPDATE',  // ← Locks the row!
    [id]
  );
  if (flight.rows[0].available_seats > 0) {
    await client.query('UPDATE flights SET available_seats = available_seats - 1');
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();  // ← Always release!
}
```

## 📊 Test Suite Breakdown

| Category | Tests | Difficulty | Importance |
|----------|-------|------------|------------|
| **Search** | 1-6 | Easy | Medium |
| **Validation** | 7-11 | Easy | Medium |
| **Concurrency** | 12-16 | Very Hard | ⭐⭐⭐ CRITICAL |
| **Performance** | 17-18 | Hard | High |
| **Data Integrity** | 19-24 | Medium | Medium |

**Tests 12-16 are worth 80% of your evaluation!**

### Critical Tests You MUST Pass

**TEST 13**: Prevent Overbooking
- 5 seats available
- 20 concurrent booking requests
- Only 5 should succeed
- This is THE test that reveals if you understand concurrency

**TEST 16**: Last Seat Race
- 1 seat available  
- 50 concurrent booking requests
- Only 1 should succeed
- The ultimate test!

## 🛠️ What's Already Done For You

✅ Database schema and migrations
✅ Connection pool setup
✅ Express routes configured
✅ TypeScript types defined
✅ Test framework set up
✅ Seed data generated
✅ Error handling structure

## ❌ What You Must Implement

You need to edit **ONE FILE**: `src/controllers/flight.controller.ts`

This file has two functions with extensive TODOs:
1. `searchFlights` - Implement search logic
2. `bookFlight` - Implement booking with concurrency handling

## ⏱️ Time Estimates

- **Search endpoint**: 15-20 minutes
- **Basic booking**: 20-30 minutes  
- **Concurrency handling**: 15-25 minutes
- **Edge cases & debugging**: 10-15 minutes

**Total**: 60-90 minutes (perfect for interview!)

## 🎬 Step-by-Step Process

### Step 1: Understand (5 min)
Read IMPLEMENTATION_GUIDE.md

### Step 2: Implement Search (20 min)
1. Add input validation
2. Query database
3. Find cheapest flight
4. Run tests 1-6: `npm test -- -t "Search"`

### Step 3: Implement Basic Booking (25 min)
1. Add input validation
2. Set up transaction
3. Check flight exists
4. Check availability
5. Update seats
6. Create booking
7. Run tests 7-11: `npm test -- -t "Validation"`

### Step 4: Fix Concurrency (25 min) ⚠️
1. Add `FOR UPDATE` to SELECT
2. Test: `npm test -- -t "Concurrency"`
3. Debug any failures
4. Ensure tests 12-16 pass

### Step 5: Final Checks (15 min)
1. Run full test suite: `npm test`
2. Fix any remaining failures
3. Clean up code

## 🔍 How to Test Your Implementation

```bash
# Run all tests
npm test

# Run specific test
npm test -- -t "TEST 13"

# Run category
npm test -- -t "Concurrency"

# Watch mode (auto-run on changes)
npm run test:watch

# Verbose output for debugging
npm test -- -t "TEST 12" --verbose
```

## 🐛 Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| All tests fail with 501 | Not implemented yet | Implement the functions! |
| Overbooking occurs | No row locking | Use `SELECT ... FOR UPDATE` |
| Tests timeout | Connection not released | Always release in finally block |
| Deadlocks | Wrong lock order | Keep transactions short |
| Pool exhausted | Not releasing connections | Check all code paths |

## 📈 Success Criteria

### Minimum (Pass Interview)
- ✅ Tests 1-11 pass (search + validation)
- ✅ Show understanding of concurrency
- ✅ Clean, readable code

### Target (Strong Pass)
- ✅ Tests 1-16 pass (including concurrency!)
- ✅ Good error handling
- ✅ Complete in < 75 minutes

### Excellent (Standout Performance)
- ✅ All 24 tests pass
- ✅ Clean, maintainable code
- ✅ Fast debugging
- ✅ Great communication

## 💡 Pro Tips

1. **Test incrementally** - Don't implement everything then test
2. **Focus on transactions** - This is 80% of the challenge
3. **Use FOR UPDATE** - Essential for preventing race conditions
4. **Always release connections** - Use try/finally blocks
5. **Think out loud** - Show your thought process
6. **Ask questions** - Better than going down wrong path
7. **Watch the clock** - Time management matters

## 🎯 Key Concepts to Know

### PostgreSQL Transactions
```sql
BEGIN;                                    -- Start transaction
SELECT * FROM flights WHERE id = ? FOR UPDATE;  -- Lock row
UPDATE flights SET available_seats = available_seats - ?;
INSERT INTO bookings (...) VALUES (...);
COMMIT;                                   -- Commit or ROLLBACK
```

### Transaction Isolation
- **READ COMMITTED**: Default in PostgreSQL
- **FOR UPDATE**: Locks selected rows
- **Atomic Operations**: All or nothing

### Connection Pooling
- Pool maintains connections
- Use `client` from pool for transactions
- Always release back to pool

## 📞 If You Get Stuck

1. Check **TROUBLESHOOTING.md** for common issues
2. Read the test error message carefully
3. Add `console.log` to debug
4. Check database state with SQL queries
5. Review **IMPLEMENTATION_GUIDE.md** relevant section
6. Reset and try again: `npm run db:setup && npm run db:seed`

## 🎓 Learning Objectives

After completing this, you'll master:
- ✅ Database transactions
- ✅ Race condition prevention
- ✅ Row-level locking
- ✅ Connection pool management
- ✅ Concurrent request handling
- ✅ Error handling patterns
- ✅ Test-driven debugging

## 🚀 Ready to Start?

1. **Read IMPLEMENTATION_GUIDE.md** (10 minutes)
2. **Open the controller file**: `src/controllers/flight.controller.ts`
3. **Run tests in watch mode**: `npm run test:watch`
4. **Start implementing!**

## 📁 File Structure

```
/Users/gauravdhalla/Desktop/playground/booking-flight/
├── README.md                    # Full specification
├── QUICKSTART.md               # 5-minute setup
├── IMPLEMENTATION_GUIDE.md     # Step-by-step (READ THIS!)
├── TEST_DESCRIPTIONS.md        # What each test checks
├── INTERVIEW_PREP.md           # Interview strategy
├── TROUBLESHOOTING.md          # Common issues
├── src/
│   ├── controllers/
│   │   └── flight.controller.ts  # ← YOU EDIT THIS FILE
│   ├── routes/
│   │   └── flight.route.ts       # Already done
│   ├── config/
│   │   └── database.ts           # Already done
│   └── types/
│       └── flight.types.ts       # Already done
├── tests/
│   └── flight.test.ts            # 24 tests
└── package.json
```

## 🎬 Let's Go!

```bash
# Open the implementation guide
cat IMPLEMENTATION_GUIDE.md

# Open the file you'll edit
code src/controllers/flight.controller.ts

# Start tests in watch mode
npm run test:watch
```

**Good luck! You've got this! 🚀**

---

*Remember: The interviewer wants to see your thought process. Think out loud, test frequently, and don't be afraid to ask questions!*

