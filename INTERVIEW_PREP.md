# Circle Interview Preparation Guide

## What to Expect

**Format**: Pair programming session (60-90 minutes)

**Task**: Implement flight booking API with focus on concurrency handling

**Difficulty**: Senior Backend Engineer level

**Key Focus Areas**:
1. Database transactions (40%)
2. Race condition prevention (40%)
3. Input validation (10%)
4. Code quality (10%)

---

## Before the Interview

### 1. Practice Setup (Do this NOW!)

```bash
cd /Users/gauravdhalla/Desktop/playground/booking-flight
npm install
npm run db:setup
npm run db:seed
npm test
```

You should see **24 tests FAIL** - this is expected!

### 2. Understand the Problem

Read in this order:
1. ✅ **QUICKSTART.md** - Get running in 5 minutes
2. ✅ **README.md** - Understand requirements
3. ✅ **IMPLEMENTATION_GUIDE.md** - Learn the approach
4. ✅ **TEST_DESCRIPTIONS.md** - Know what each test checks

### 3. Practice Implementation

Time yourself implementing the solution:
- **Target**: 60-75 minutes
- **Minimum**: Search + basic booking working
- **Goal**: All concurrency tests passing

### 4. Key Concepts to Review

**PostgreSQL Transactions**:
```sql
BEGIN;
SELECT ... FOR UPDATE;  -- Lock rows
UPDATE ...;
INSERT ...;
COMMIT;  -- or ROLLBACK on error
```

**Transaction Isolation**:
- Default: READ COMMITTED
- FOR UPDATE provides row-level locks
- Prevents dirty reads and race conditions

**Connection Pooling**:
- Always use client from pool for transactions
- Always release in finally block
- Handle pool exhaustion gracefully

---

## During the Interview

### Phase 1: Understanding (5 min)

Ask clarifying questions:
- "What's the database schema?"
- "Are there existing tests I should run?"
- "What's the expected behavior for concurrent bookings?"
- "Should I prioritize certain features?"

### Phase 2: Setup (2 min)

```bash
# Check everything works
npm install
npm run db:setup
npm run db:seed
npm test
```

### Phase 3: Implementation (45-70 min)

**Priority Order**:
1. **Search endpoint** (15 min)
   - Input validation
   - Database query
   - Find cheapest flight
   
2. **Basic booking** (20 min)
   - Input validation
   - Transaction setup
   - Create booking

3. **Concurrency handling** (20 min) ⭐ CRITICAL
   - Add FOR UPDATE
   - Proper transaction handling
   - Test with concurrent requests

4. **Edge cases** (10 min)
   - Error handling
   - Rollback logic
   - Connection cleanup

### Phase 4: Testing (8 min)

```bash
# Run tests frequently!
npm test

# Focus on concurrency tests
npm test -- -t "Concurrency"

# Debug specific failures
npm test -- -t "TEST 13" --verbose
```

---

## Common Interview Mistakes

### ❌ Don't Do This

1. **Starting without understanding**
   - Don't jump into coding immediately
   - Ask questions first

2. **Not testing incrementally**
   - Don't implement everything then test
   - Test after each function

3. **Ignoring race conditions**
   - Don't assume queries are atomic
   - Always use transactions + locks

4. **Silent debugging**
   - Don't debug without explaining
   - Think out loud

5. **Not handling errors**
   - Don't let exceptions crash the server
   - Always return proper status codes

### ✅ Do This

1. **Communicate constantly**
   - "I'm thinking about..."
   - "Let me test this..."
   - "I see the issue..."

2. **Test frequently**
   - After each function
   - After each fix
   - Use targeted tests

3. **Handle concurrency first**
   - Use transactions
   - Use FOR UPDATE
   - This is what they're testing!

4. **Write clean code**
   - Consistent naming
   - Clear structure
   - Comments for complex logic

5. **Manage time**
   - Don't get stuck on one issue
   - Move on and come back
   - Prioritize working over perfect

---

## Key Implementation Patterns

### Pattern 1: Input Validation
```typescript
if (!origin || !destination || !departure_date) {
  res.status(400).json({ error: 'Missing required fields' });
  return;
}
```

### Pattern 2: Database Transaction
```typescript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  
  // Your work here
  
  await client.query('COMMIT');
  res.status(200).json({ success: true });
} catch (error) {
  await client.query('ROLLBACK');
  console.error(error);
  res.status(500).json({ error: 'Internal error' });
} finally {
  client.release();
}
```

### Pattern 3: Row Locking (CRITICAL!)
```typescript
const result = await client.query(
  'SELECT * FROM flights WHERE id = $1 FOR UPDATE',
  [flight_id]
);

if (result.rows.length === 0) {
  throw new Error('Flight not found');
}

const flight = result.rows[0];

if (flight.available_seats < seats_booked) {
  throw new Error('Not enough seats');
}
```

### Pattern 4: Atomic Update
```typescript
await client.query(
  'UPDATE flights SET available_seats = available_seats - $1 WHERE id = $2',
  [seats_booked, flight_id]
);
```

---

## Red Flags (What NOT to do)

🚩 **Using pool.query() for transactions**
```typescript
// BAD - might use different connections
await pool.query('BEGIN');
await pool.query('UPDATE ...');
await pool.query('COMMIT');
```

🚩 **Not locking rows**
```typescript
// BAD - race condition!
const flight = await query('SELECT * FROM flights WHERE id = ?');
if (flight.available_seats > 0) {
  await query('UPDATE flights SET available_seats = available_seats - 1');
}
```

🚩 **Not releasing connections**
```typescript
// BAD - connection leak!
const client = await pool.connect();
await client.query('...');
// Forgot client.release()!
```

🚩 **Not handling transaction errors**
```typescript
// BAD - no rollback!
await client.query('BEGIN');
try {
  await client.query('...');
  await client.query('COMMIT');
} finally {
  client.release();
}
// What if query fails? Transaction hangs!
```

---

## What Interviewers Want to See

### Technical Skills (70%)
- ✅ Proper transaction usage
- ✅ Understanding of race conditions
- ✅ Correct use of row locking
- ✅ Error handling
- ✅ Input validation

### Soft Skills (30%)
- ✅ Clear communication
- ✅ Systematic debugging
- ✅ Time management
- ✅ Asking good questions
- ✅ Handling pressure well

---

## Success Metrics

### Minimum Success
- ✅ Search endpoint works (Tests 1-6 pass)
- ✅ Basic booking works (Tests 7-11 pass)
- ✅ Shows understanding of concurrency
- ✅ Clean, readable code

### Strong Performance
- ✅ All basic tests pass (Tests 1-11)
- ✅ Most concurrency tests pass (Tests 12-16)
- ✅ Good error handling
- ✅ Fast debugging

### Excellent Performance
- ✅ All 24 tests pass
- ✅ Clean, maintainable code
- ✅ Efficient debugging
- ✅ Good communication throughout
- ✅ Completed in < 75 minutes

---

## Interview Day Checklist

**Before Interview**:
- [ ] PostgreSQL running
- [ ] Codebase cloned and setup
- [ ] All tests run (and fail initially)
- [ ] Reviewed key concepts
- [ ] IDE ready with controller file open
- [ ] Terminal ready with test command

**During Interview**:
- [ ] Listen to requirements carefully
- [ ] Ask clarifying questions
- [ ] Explain approach before coding
- [ ] Test incrementally
- [ ] Think out loud
- [ ] Handle concurrency properly
- [ ] Run final test suite

**After Each Implementation**:
- [ ] Run relevant tests
- [ ] Check test output
- [ ] Fix failures immediately
- [ ] Verify no regressions

---

## Time Breakdown (60 min interview)

- **0-5 min**: Questions and understanding
- **5-8 min**: Verify setup and run tests
- **8-23 min**: Implement search endpoint (15 min)
- **23-43 min**: Implement booking (20 min)
- **43-53 min**: Fix concurrency issues (10 min)
- **53-58 min**: Final testing and fixes (5 min)
- **58-60 min**: Questions and wrap-up (2 min)

---

## Final Tips

1. **Concurrency is 80% of the challenge** - Get this right!
2. **Test after every change** - Don't accumulate bugs
3. **Use the boilerplate** - Database, routes already set up
4. **Read error messages** - They tell you what's wrong
5. **Stay calm** - The interviewer wants you to succeed
6. **Ask for hints** - If stuck for > 5 minutes
7. **Prioritize working code** - Over perfect code
8. **Watch the clock** - Keep track of time

---

## Post-Interview

Whether you pass or not, this is excellent practice for:
- Database transactions
- Concurrency handling
- Time-pressured coding
- System design

Use this setup to practice multiple times!

---

## Quick Reference Commands

```bash
# Setup
npm install
npm run db:setup
npm run db:seed

# Development
npm run dev                    # Start server
npm test                       # Run all tests
npm test -- -t "TEST 13"      # Run specific test
npm test -- -t "Concurrency"  # Run concurrency tests
npm run test:watch            # Watch mode

# Debugging
psql -U postgres -d flight_booking
\dt                           # Show tables
\d flights                    # Show flights schema
SELECT * FROM flights LIMIT 5;
```

---

**You've got this! 🚀**

Remember: The interviewer is rooting for you. Show them you can:
1. Understand complex requirements
2. Handle race conditions properly
3. Debug systematically
4. Write clean code under pressure

Good luck with your Circle interview!

