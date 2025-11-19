# Quick Reference Card - Print This!

## 🔥 Critical Concepts

### Transaction Pattern (MEMORIZE THIS!)
```typescript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  
  // Lock the row (prevents race conditions)
  const result = await client.query(
    'SELECT * FROM flights WHERE id = $1 FOR UPDATE',
    [flight_id]
  );
  
  // Check availability
  const flight = result.rows[0];
  if (flight.available_seats < seats_booked) {
    throw new Error('Not enough seats');
  }
  
  // Update atomically
  await client.query(
    'UPDATE flights SET available_seats = available_seats - $1 WHERE id = $2',
    [seats_booked, flight_id]
  );
  
  // Create booking
  await client.query(
    'INSERT INTO bookings (...) VALUES (...)',
    [...]
  );
  
  await client.query('COMMIT');
  return success;
  
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();  // ALWAYS!
}
```

---

## 📋 Input Validation Checklist

### Search Endpoint
- [ ] origin provided
- [ ] destination provided
- [ ] departure_date provided
- [ ] Airport codes are 3 letters
- [ ] Airport codes are uppercase
- [ ] Date format is YYYY-MM-DD
- [ ] Date is not in the past

### Booking Endpoint
- [ ] flight_id provided
- [ ] passenger_name provided (not empty)
- [ ] passenger_email provided
- [ ] Email format valid (regex)
- [ ] seats_booked provided
- [ ] seats_booked is positive integer
- [ ] seats_booked > 0

---

## ⚡ Common Error Status Codes

| Code | When to Use |
|------|-------------|
| 200  | Success |
| 201  | Created (alternative for bookings) |
| 400  | Bad request (validation failed) |
| 404  | Flight not found |
| 409  | Conflict (not enough seats) |
| 500  | Internal server error |

---

## 🎯 Test Priorities

### Must Pass (Interview Success)
- Tests 12-16 (Concurrency) ⭐⭐⭐⭐⭐

### Should Pass (Strong Interview)
- Tests 1-6 (Search)
- Tests 7-11 (Validation)
- Tests 12-16 (Concurrency)

### Nice to Pass (Exceptional)
- All 24 tests

---

## 🐛 Debug Commands

```bash
# Run specific test
npm test -- -t "TEST 13"

# Run test category
npm test -- -t "Concurrency"

# Verbose output
npm test -- --verbose

# Check database
psql -U postgres -d flight_booking

# Count flights
SELECT COUNT(*) FROM flights;

# Check specific flight
SELECT * FROM flights WHERE id = 'xxx';

# Check bookings for flight
SELECT * FROM bookings WHERE flight_id = 'xxx';

# Verify consistency
SELECT 
  f.available_seats,
  f.total_seats,
  COALESCE(SUM(b.seats_booked), 0) as booked
FROM flights f
LEFT JOIN bookings b ON f.id = b.flight_id
WHERE f.id = 'xxx'
GROUP BY f.id;
```

---

## ❌ Common Mistakes

### Mistake 1: Using pool instead of client
```typescript
// ❌ WRONG
await pool.query('BEGIN');
await pool.query('UPDATE ...');  // Might use different connection!
await pool.query('COMMIT');

// ✅ CORRECT
const client = await pool.connect();
await client.query('BEGIN');
await client.query('UPDATE ...');
await client.query('COMMIT');
client.release();
```

### Mistake 2: Not locking rows
```typescript
// ❌ WRONG - Race condition!
const flight = await query('SELECT * FROM flights WHERE id = ?');
if (flight.available_seats > 0) {
  await query('UPDATE flights ...');
}

// ✅ CORRECT - Locks row
await client.query('BEGIN');
const flight = await client.query('SELECT * FROM flights WHERE id = ? FOR UPDATE');
if (flight.rows[0].available_seats > 0) {
  await client.query('UPDATE flights ...');
}
await client.query('COMMIT');
```

### Mistake 3: Not releasing connections
```typescript
// ❌ WRONG
const client = await pool.connect();
await client.query('...');
// Connection never released!

// ✅ CORRECT
const client = await pool.connect();
try {
  await client.query('...');
} finally {
  client.release();  // Always in finally!
}
```

### Mistake 4: Not rolling back on error
```typescript
// ❌ WRONG
try {
  await client.query('BEGIN');
  await client.query('...');
  await client.query('COMMIT');
} finally {
  client.release();
}

// ✅ CORRECT
try {
  await client.query('BEGIN');
  await client.query('...');
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');  // Important!
  throw error;
} finally {
  client.release();
}
```

---

## 📝 SQL Queries You'll Need

### Search for flights
```sql
SELECT * FROM flights
WHERE origin = $1
  AND destination = $2
  AND departure_date = $3
  AND available_seats > 0
ORDER BY price ASC
```

### Lock and check availability
```sql
SELECT * FROM flights 
WHERE id = $1 
FOR UPDATE
```

### Update seats
```sql
UPDATE flights 
SET available_seats = available_seats - $1,
    updated_at = NOW()
WHERE id = $2
```

### Create booking
```sql
INSERT INTO bookings 
(id, flight_id, passenger_name, passenger_email, 
 seats_booked, total_price, booking_status, booking_reference)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING *
```

---

## ⏱️ Time Management

| Phase | Time | Cumulative |
|-------|------|------------|
| Questions & Setup | 5 min | 5 min |
| Search Implementation | 15 min | 20 min |
| Booking Implementation | 25 min | 45 min |
| Concurrency Fixing | 15 min | 60 min |
| Testing & Debug | 10 min | 70 min |
| Buffer | 20 min | 90 min |

---

## 🎯 What Interviewers Look For

### Technical (70%)
- ✅ Understands transactions
- ✅ Uses row-level locking
- ✅ Prevents race conditions
- ✅ Handles errors properly
- ✅ Validates input correctly

### Soft Skills (30%)
- ✅ Thinks out loud
- ✅ Asks clarifying questions
- ✅ Debugs systematically
- ✅ Tests incrementally
- ✅ Manages time well

---

## 💡 Key Insights

1. **FOR UPDATE is not optional** - It's mandatory for preventing overbooking
2. **Always use client, not pool** - For transactions
3. **Release in finally block** - Prevents connection leaks
4. **Test after each function** - Don't implement everything then test
5. **Concurrency is 80% of challenge** - Focus here!

---

## 🚦 Red Flags vs Green Flags

### 🚩 Red Flags (Don't Do)
- Not using transactions
- Not using FOR UPDATE
- Not releasing connections
- Silent debugging (not explaining)
- Testing only at the end
- Giving up after first failure

### ✅ Green Flags (Do This)
- Clear transaction boundaries
- Row-level locking
- Proper error handling
- Thinking out loud
- Incremental testing
- Systematic debugging

---

## 📊 Test Categories

| Tests | Category | Key Concept |
|-------|----------|-------------|
| 1-6   | Search | Query + filter |
| 7-11  | Validation | Input checking |
| 12-16 | Concurrency | Transactions + locks |
| 17-18 | Performance | Connection pooling |
| 19-24 | Integrity | Data consistency |

---

## 🔥 Last Minute Tips

1. **Read error messages** - They tell you what's wrong
2. **console.log is your friend** - Debug liberally
3. **Run tests often** - After every change
4. **Focus on TEST 13** - This is the critical one
5. **Keep calm** - You're prepared!

---

## 📞 Emergency Checklist (Interview Day)

Pre-interview:
- [ ] PostgreSQL running
- [ ] Database seeded
- [ ] Tests run (and fail initially)
- [ ] Controller file open
- [ ] Terminal ready

During interview:
- [ ] Listen carefully to requirements
- [ ] Ask clarifying questions
- [ ] Explain approach before coding
- [ ] Test incrementally
- [ ] Think out loud
- [ ] Watch the clock

Post-implementation:
- [ ] Run full test suite
- [ ] Fix any failures
- [ ] Explain your solution
- [ ] Answer questions confidently

---

## 🎓 Key Takeaways

**The Core Problem**: Prevent overbooking when multiple users book simultaneously

**The Solution**: Database transactions + row-level locking

**The Pattern**:
1. BEGIN transaction
2. SELECT ... FOR UPDATE (lock row)
3. Check availability
4. UPDATE seats
5. INSERT booking
6. COMMIT
7. Release connection (in finally)

**The Test**: TEST 13 - 5 seats, 20 requests, only 5 should succeed

---

**You've got this! 🚀**

Print this card and keep it handy during practice and interview prep!

