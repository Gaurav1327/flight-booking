# Troubleshooting Guide

Common issues and their solutions.

## Setup Issues

### Issue: "database does not exist"
```
Error: database "flight_booking" does not exist
```

**Solution**:
```bash
npm run db:setup
```

If that fails, manually create the database:
```bash
psql -U postgres -c "CREATE DATABASE flight_booking;"
npm run db:setup
```

---

### Issue: "relation does not exist"
```
Error: relation "flights" does not exist
```

**Solution**: Tables weren't created
```bash
npm run db:setup
```

---

### Issue: "no pg_hba.conf entry"
```
Error: no pg_hba.conf entry for host
```

**Solution**: PostgreSQL authentication issue

1. Find pg_hba.conf:
```bash
psql -U postgres -c "SHOW hba_file;"
```

2. Add this line:
```
local   all   all   trust
```

3. Restart PostgreSQL:
```bash
# macOS
brew services restart postgresql

# Linux
sudo systemctl restart postgresql
```

---

### Issue: "Connection refused"
```
Error: connect ECONNREFUSED 127.0.0.1:5432
```

**Solution**: PostgreSQL not running

```bash
# macOS
brew services start postgresql

# Linux
sudo systemctl start postgresql

# Check if running
psql -U postgres -c "SELECT version();"
```

---

## Test Issues

### Issue: All tests return 501
```
Tests: 24 failed
All tests show: 501 Not implemented
```

**This is expected!** You need to implement the logic in `src/controllers/flight.controller.ts`.

---

### Issue: Tests timeout
```
Error: Timeout - Async callback was not invoked within the 5000ms timeout
```

**Causes**:
1. Infinite loop in your code
2. Database deadlock
3. Forgot to release database connection
4. Missing res.status().json() call

**Solution**:
```typescript
// Always release connections
const client = await pool.connect();
try {
  // Your code
} catch (error) {
  // Handle error
} finally {
  client.release(); // ← Critical!
}

// Always send response
res.status(200).json({ success: true });
return; // ← Make sure to return
```

---

### Issue: Connection pool exhausted
```
Error: sorry, too many clients already
```

**Cause**: Not releasing database connections

**Solution**:
```typescript
// BAD ❌
const client = await pool.connect();
await client.query('...');
// Forgot to release!

// GOOD ✅
const client = await pool.connect();
try {
  await client.query('...');
} finally {
  client.release(); // Always in finally!
}
```

**Temporary Fix**:
Increase pool size in `src/config/database.ts`:
```typescript
max: parseInt(process.env.DATABASE_POOL_MAX || '20'),
```

---

### Issue: Tests pass individually but fail together
```
npm test -- -t "TEST 12" ✓ passes
npm test                 ✗ fails
```

**Cause**: Tests not isolated, database state polluted

**Solution**: Check test setup
```typescript
beforeEach(async () => {
  await cleanupDatabase(pool);
});
```

---

### Issue: Overbooking in concurrency tests
```
TEST 13: Expected 5 bookings, got 7
Available seats: -2
```

**Cause**: Race condition - not using row-level locking

**Solution**:
```typescript
// BAD ❌
const flight = await pool.query('SELECT * FROM flights WHERE id = $1', [id]);
if (flight.available_seats >= seats) {
  await pool.query('UPDATE flights SET available_seats = available_seats - $1', [seats]);
}
// Problem: Two requests can read same value simultaneously!

// GOOD ✅
await client.query('BEGIN');
const flight = await client.query(
  'SELECT * FROM flights WHERE id = $1 FOR UPDATE',  // ← Lock the row!
  [id]
);
if (flight.rows[0].available_seats >= seats) {
  await client.query('UPDATE flights SET available_seats = available_seats - $1', [seats]);
}
await client.query('COMMIT');
```

---

### Issue: Transaction deadlock
```
Error: deadlock detected
```

**Cause**: Multiple transactions waiting for each other

**Solution**:
1. Always acquire locks in same order
2. Keep transactions short
3. Don't hold locks during external calls

```typescript
// Good transaction pattern
await client.query('BEGIN');
// Lock flight first
await client.query('SELECT * FROM flights WHERE id = $1 FOR UPDATE', [id]);
// Do work quickly
// Commit ASAP
await client.query('COMMIT');
```

---

## Runtime Issues

### Issue: Server crashes on request
```
TypeError: Cannot read property 'rows' of undefined
```

**Cause**: Query result not checked

**Solution**:
```typescript
// BAD ❌
const flight = await pool.query('...');
console.log(flight.rows[0].id); // Might not exist!

// GOOD ✅
const result = await pool.query('...');
if (result.rows.length === 0) {
  res.status(404).json({ error: 'Not found' });
  return;
}
const flight = result.rows[0];
```

---

### Issue: "Column does not exist"
```
Error: column "available_seat" does not exist
```

**Cause**: Typo in column name

**Solution**: Check schema
```bash
psql -U postgres -d flight_booking -c "\d flights"
```

Column names:
- `available_seats` (not available_seat)
- `departure_date` (not departureDate)
- `passenger_name` (not passengerName)

---

### Issue: Price calculation wrong
```
Expected: 599.98
Got: "299.99299.99"
```

**Cause**: String concatenation instead of multiplication

**Solution**:
```typescript
// BAD ❌
const total = flight.price + seats_booked; // Wrong operator!
const total = flight.price * seats_booked; // If price is string!

// GOOD ✅
const total = parseFloat(flight.price) * seats_booked;
// OR use numeric type in database
```

---

### Issue: Date comparison not working
```
Expected: 400 (past date rejected)
Got: 200 (past date accepted)
```

**Cause**: String comparison instead of date comparison

**Solution**:
```typescript
// BAD ❌
if (departure_date < '2025-11-18') // String comparison!

// GOOD ✅
const searchDate = new Date(departure_date);
const today = new Date();
today.setHours(0, 0, 0, 0); // Reset time
if (searchDate < today) {
  // Reject
}
```

---

## Database Issues

### Issue: Check constraint violation
```
Error: new row violates check constraint "valid_seats"
```

**Cause**: Trying to set available_seats < 0 or > total_seats

**Solution**: Check before update
```typescript
if (flight.available_seats < seats_booked) {
  res.status(409).json({ error: 'Not enough seats' });
  return;
}
```

---

### Issue: Unique constraint violation
```
Error: duplicate key value violates unique constraint "bookings_booking_reference_key"
```

**Cause**: Booking reference collision

**Solution**: Use better random generation
```typescript
// Better random reference
const bookingReference = `BK${Date.now()}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

// Or use UUID
const bookingReference = `BK${uuidv4().substring(0, 8).toUpperCase()}`;
```

---

### Issue: Foreign key violation
```
Error: violates foreign key constraint "bookings_flight_id_fkey"
```

**Cause**: Trying to book non-existent flight

**Solution**: Check flight exists first
```typescript
const flight = await client.query('SELECT * FROM flights WHERE id = $1 FOR UPDATE', [flight_id]);
if (flight.rows.length === 0) {
  res.status(404).json({ error: 'Flight not found' });
  return;
}
```

---

## Performance Issues

### Issue: Search queries very slow
```
Query takes > 5 seconds
```

**Solution**: Check indexes exist
```sql
-- Should see these indexes:
\di

-- If missing, create them:
CREATE INDEX idx_flights_search ON flights(origin, destination, departure_date, price);
CREATE INDEX idx_flights_available_seats ON flights(available_seats);
```

---

### Issue: Tests take too long
```
Test suite takes > 2 minutes
```

**Causes**:
1. Not using --runInBand
2. Too many database roundtrips
3. Not using prepared statements

**Solution**:
```bash
# Run tests sequentially
npm test -- --runInBand

# Or configure in package.json (already done)
"test": "NODE_ENV=test jest --verbose --runInBand --forceExit"
```

---

## Common Logic Errors

### Error: Using pool instead of client for transactions
```typescript
// BAD ❌
await pool.query('BEGIN');
await pool.query('...');
await pool.query('COMMIT');
// Different connections might be used!

// GOOD ✅
const client = await pool.connect();
await client.query('BEGIN');
await client.query('...');
await client.query('COMMIT');
client.release();
```

---

### Error: Not handling transaction errors
```typescript
// BAD ❌
try {
  await client.query('BEGIN');
  // ... work ...
  await client.query('COMMIT');
} finally {
  client.release();
}
// If error, transaction never rolled back!

// GOOD ✅
try {
  await client.query('BEGIN');
  // ... work ...
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK'); // ← Important!
  throw error;
} finally {
  client.release();
}
```

---

### Error: Checking availability without lock
```typescript
// BAD ❌
const flight = await client.query('SELECT * FROM flights WHERE id = $1', [id]);
// ... later ...
if (flight.available_seats >= seats) // Stale data!

// GOOD ✅
const flight = await client.query('SELECT * FROM flights WHERE id = $1 FOR UPDATE', [id]);
if (flight.rows[0].available_seats >= seats) // Fresh, locked data
```

---

## Debug Commands

### Check database state
```sql
-- Connect to database
psql -U postgres -d flight_booking

-- Check flights
SELECT id, flight_number, available_seats, total_seats FROM flights LIMIT 10;

-- Check bookings
SELECT id, flight_id, seats_booked, booking_reference FROM bookings LIMIT 10;

-- Check consistency
SELECT 
  f.id,
  f.total_seats,
  f.available_seats,
  COALESCE(SUM(b.seats_booked), 0) as total_booked,
  f.total_seats - COALESCE(SUM(b.seats_booked), 0) as expected_available,
  f.available_seats - (f.total_seats - COALESCE(SUM(b.seats_booked), 0)) as discrepancy
FROM flights f
LEFT JOIN bookings b ON f.id = b.flight_id
GROUP BY f.id
HAVING f.available_seats != f.total_seats - COALESCE(SUM(b.seats_booked), 0);
```

### Reset database
```bash
npm run db:setup
npm run db:seed
```

### Check logs
```bash
# Watch logs while running tests
npm run dev &
tail -f app.log
```

### Debug specific test
```bash
# Run single test with full output
npm test -- -t "TEST 13" --verbose --no-coverage

# Add console.logs in your code
console.error('DEBUG: available_seats =', flight.available_seats);
```

---

## Getting Help

If you're still stuck:

1. **Read the error message carefully** - it usually tells you what's wrong
2. **Check TEST_DESCRIPTIONS.md** - explains what each test expects
3. **Read IMPLEMENTATION_GUIDE.md** - step-by-step implementation
4. **Check database state** - use SQL queries above
5. **Add logging** - console.log/console.error to debug
6. **Run tests individually** - isolate the problem
7. **Review transaction pattern** - most issues are concurrency-related

---

## Still Not Working?

Double-check the essentials:

✅ PostgreSQL running?
```bash
psql -U postgres -c "SELECT 1;"
```

✅ Database created?
```bash
psql -U postgres -c "\l" | grep flight_booking
```

✅ Tables exist?
```bash
psql -U postgres -d flight_booking -c "\dt"
```

✅ Data seeded?
```bash
psql -U postgres -d flight_booking -c "SELECT COUNT(*) FROM flights;"
# Should show ~18,900 flights
```

✅ Dependencies installed?
```bash
ls node_modules | grep pg
```

✅ Environment variables?
```bash
cat .env
```

---

Good luck debugging! 🐛🔧

