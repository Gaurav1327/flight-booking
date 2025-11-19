# Test Suite Description

This document explains each of the 24 tests and what they're checking for.

## Flight Search Tests (1-6)

### TEST 1: Find Cheapest Flight
**Purpose**: Verify that the API correctly identifies the cheapest flight among multiple options.

**Setup**: Creates 3 flights from JFK to LAX with prices: $500, $300, $450

**Expected Behavior**:
- Returns all 3 flights
- Identifies $300 flight as cheapest
- Response includes both `flights` array and `cheapest` object

**Common Failures**:
- Not ordering by price
- Not returning cheapest separately
- Including flights with 0 seats

---

### TEST 2: Filter Out Unavailable Flights
**Purpose**: Ensure flights with 0 available seats are not returned in search results.

**Setup**: Creates 2 flights, one with 0 seats, one with 10 seats

**Expected Behavior**:
- Returns only 1 flight (the one with 10 seats)
- Filters out the flight with 0 available seats

**Common Failures**:
- Not checking `available_seats > 0` in query
- Returning all flights regardless of availability

---

### TEST 3: Validate Required Parameters
**Purpose**: Test that the API returns 400 error when required query parameters are missing.

**Setup**: Makes request with only `origin`, missing `destination` and `departure_date`

**Expected Behavior**:
- Returns 400 Bad Request
- Returns error message indicating missing parameters

**Common Failures**:
- Returning 500 instead of 400
- Not validating all required parameters
- Proceeding with null/undefined values

---

### TEST 4: Validate Airport Code Format
**Purpose**: Ensure airport codes are exactly 3 uppercase letters.

**Setup**: Sends request with invalid airport code "JFKX" (4 letters)

**Expected Behavior**:
- Returns 400 Bad Request
- Error message about invalid airport code format

**Common Failures**:
- Not validating format
- Accepting any string
- Case-insensitive validation (should require uppercase)

---

### TEST 5: Reject Past Dates
**Purpose**: Prevent searching for flights in the past.

**Setup**: Sends request with date "2020-01-01"

**Expected Behavior**:
- Returns 400 Bad Request
- Error message about date being in the past

**Common Failures**:
- Not comparing with current date
- Timezone issues
- Allowing past dates

---

### TEST 6: Validate Date Format
**Purpose**: Ensure date is in YYYY-MM-DD format.

**Setup**: Sends request with "invalid-date"

**Expected Behavior**:
- Returns 400 Bad Request
- Error message about invalid date format

**Common Failures**:
- Not validating format
- Accepting any string
- Server crashes on invalid date

---

## Booking Validation Tests (7-11)

### TEST 7: Validate All Required Fields
**Purpose**: Ensure all required fields are provided for booking.

**Setup**: Sends booking request with only `passenger_name`

**Expected Behavior**:
- Returns 400 Bad Request
- Error message listing missing fields

**Common Failures**:
- Only checking one field
- Proceeding with undefined values
- Returning 500 instead of 400

---

### TEST 8: Validate Email Format
**Purpose**: Ensure valid email format.

**Setup**: Sends booking with "invalid-email" (no @ or domain)

**Expected Behavior**:
- Returns 400 Bad Request
- Error message about invalid email

**Common Failures**:
- Not validating email
- Weak regex allowing invalid formats
- Accepting any string with @

---

### TEST 9: Non-Existent Flight
**Purpose**: Handle booking attempts for flights that don't exist.

**Setup**: Sends booking with random UUID that doesn't exist in database

**Expected Behavior**:
- Returns 404 Not Found
- Error message about flight not found

**Common Failures**:
- Returning 500 or 400 instead of 404
- Not checking if flight exists
- Database error not handled

---

### TEST 10: Reject Invalid Seat Counts
**Purpose**: Prevent booking 0 or negative seats.

**Setup**: Sends booking request with `seats_booked: 0`

**Expected Behavior**:
- Returns 400 Bad Request
- Error message about invalid seat count

**Common Failures**:
- Not checking if seats_booked > 0
- Accepting negative numbers
- Not validating integer type

---

### TEST 11: Reject Booking Exceeding Availability
**Purpose**: Prevent booking more seats than available.

**Setup**: Flight has 5 available seats, request attempts to book 10

**Expected Behavior**:
- Returns 409 Conflict
- Error message indicating insufficient seats

**Common Failures**:
- Returning 400 instead of 409
- Not checking availability before booking
- Race condition allows overbooking

---

## Concurrency Tests (12-16) ⚠️ CRITICAL

### TEST 12: Concurrent Bookings - Exact Capacity
**Purpose**: Verify system handles exactly N concurrent requests for N available seats.

**Setup**: 
- Flight has 10 available seats
- 10 concurrent requests for 1 seat each

**Expected Behavior**:
- All 10 bookings succeed
- Available seats becomes exactly 0
- No overbooking
- No lost bookings

**Common Failures**:
- Overbooking (more than 10 succeed)
- Lost bookings (less than 10 succeed)
- Race condition in seat checking
- Not using transactions

**How to Fix**:
```sql
BEGIN;
SELECT * FROM flights WHERE id = ? FOR UPDATE;
-- Check availability
UPDATE flights SET available_seats = available_seats - ?;
COMMIT;
```

---

### TEST 13: Prevent Overbooking ⭐ MOST IMPORTANT
**Purpose**: THE critical test - prevent overbooking under high concurrency.

**Setup**:
- Flight has 5 available seats
- 20 concurrent requests for 1 seat each

**Expected Behavior**:
- Exactly 5 bookings succeed (200/201)
- Exactly 15 bookings fail (409)
- Available seats is exactly 0
- No partial bookings
- Database consistency maintained

**Common Failures**:
- Overbooking: More than 5 succeed
- Race condition between check and update
- Not using row-level locking
- Transaction isolation too weak

**This test failing means**:
- ❌ Your implementation has race conditions
- ❌ Not using FOR UPDATE
- ❌ Not using transactions properly
- ❌ Reading and updating in separate queries

---

### TEST 14: High Volume Concurrent Requests
**Purpose**: Test system under realistic high load.

**Setup**:
- Flight has 50 available seats
- 100 concurrent requests for 1 seat each

**Expected Behavior**:
- Exactly 50 succeed
- Exactly 50 fail
- Available seats is 0
- Database shows exactly 50 bookings
- No inconsistencies

**Common Failures**:
- Database pool exhaustion
- Timeouts
- Inconsistent state (bookings created but seats not updated)
- Deadlocks

**Performance Requirement**:
- Should complete in < 10 seconds
- No database crashes
- No connection leaks

---

### TEST 15: Varying Seat Counts
**Purpose**: Test concurrent bookings with different seat quantities.

**Setup**:
- Flight has 100 available seats
- 10 requests for 1 seat
- 10 requests for 5 seats
- 10 requests for 10 seats
- Total if all succeed: 160 seats (exceeds capacity)

**Expected Behavior**:
- Total booked seats ≤ 100
- Available seats = 100 - total_booked
- No overbooking
- Proper handling of larger booking quantities

**Common Failures**:
- Overbooking with varying quantities
- Incorrect calculation of total booked
- Some large bookings succeed when they shouldn't

---

### TEST 16: Last Seat Race Condition ⭐
**Purpose**: The ultimate concurrency test - 50 people racing for 1 seat.

**Setup**:
- Flight has exactly 1 available seat
- 50 concurrent requests for 1 seat

**Expected Behavior**:
- Exactly 1 booking succeeds
- 49 bookings fail with 409
- Available seats becomes 0
- The "winner" is determined fairly (first to acquire lock)

**Common Failures**:
- Multiple bookings succeed (overbooking)
- No bookings succeed (deadlock)
- Inconsistent state

**If this passes, you've nailed concurrency! 🎉**

---

## Database & Performance Tests (17-18)

### TEST 17: Connection Pool Exhaustion
**Purpose**: Test graceful handling when connection pool is exhausted.

**Setup**:
- Creates 5 flights
- Sends 125 concurrent requests (more than typical pool size)

**Expected Behavior**:
- All requests handled without crashes
- Returns appropriate status codes (200, 409, or 503)
- No requests hang indefinitely
- Connections properly released

**Common Failures**:
- Requests timeout
- App crashes
- "too many clients" error
- Memory leaks

**Fix**: Always release connections in finally block

---

### TEST 18: Deadlock Handling
**Purpose**: Ensure no deadlocks occur with concurrent transactions.

**Setup**:
- Multiple concurrent bookings
- Simulates scenario that could cause deadlock

**Expected Behavior**:
- No deadlock errors (PostgreSQL error code 40P01)
- All transactions complete
- No hanging transactions

**Common Failures**:
- Deadlocks from improper lock ordering
- Transactions never complete
- Database hangs

---

## Data Integrity Tests (19-24)

### TEST 19: Referential Integrity
**Purpose**: Verify bookings correctly reference flights (foreign key).

**Setup**: Creates booking and verifies relationship

**Expected Behavior**:
- Booking.flight_id matches Flight.id
- Can join bookings with flights
- Foreign key constraint enforced

---

### TEST 20: Unique Booking References
**Purpose**: Every booking must have unique reference number.

**Setup**: Creates 50 concurrent bookings

**Expected Behavior**:
- All booking references are unique
- No duplicates
- Can use for lookup

**Common Failures**:
- Using timestamp only (duplicates in concurrent requests)
- Not checking uniqueness
- Weak random generation

---

### TEST 21: Large Booking Requests
**Purpose**: Handle booking large number of seats at once.

**Setup**: Flight has 200 seats, book 150 in one request

**Expected Behavior**:
- Booking succeeds
- Available seats updated correctly
- Price calculated correctly (150 × seat_price)

---

### TEST 22: SQL Injection Prevention
**Purpose**: Verify SQL injection attacks are prevented.

**Setup**: Sends name with SQL injection attempt: `Robert'; DROP TABLE bookings; --`

**Expected Behavior**:
- Request handled safely
- Table not dropped
- Either succeeds (name stored as-is) or fails validation
- Never executes injected SQL

**Fix**: Use parameterized queries (`$1, $2`)

---

### TEST 23: Transaction Rollback
**Purpose**: Verify failed bookings don't partially update database.

**Setup**:
- Book 2 seats successfully
- Attempt to book 10 seats (more than available)

**Expected Behavior**:
- First booking succeeds and updates seats
- Second booking fails
- Available seats doesn't change from failed attempt
- Atomic operation (all or nothing)

**Common Failures**:
- Seats decremented even when booking fails
- Booking created but seats not updated
- Partial updates

---

### TEST 24: Multi-Flight Concurrency
**Purpose**: Verify system handles concurrent bookings across different flights.

**Setup**:
- 3 different flights
- 15 concurrent requests per flight

**Expected Behavior**:
- Each flight handled independently
- No cross-flight interference
- All flights end with 0 available seats
- Total bookings match expected

**Common Failures**:
- Locking wrong rows
- Deadlocks between different flights
- Global lock instead of row-level

---

## Test Categories Summary

| Category | Tests | Pass Rate | Importance |
|----------|-------|-----------|------------|
| Search | 1-6 | Should be 100% | Medium |
| Validation | 7-11 | Should be 100% | Medium |
| **Concurrency** | **12-16** | **Critical!** | **HIGHEST** |
| Performance | 17-18 | 80%+ acceptable | High |
| Integrity | 19-24 | Should be 100% | Medium |

---

## Debugging Failed Tests

### Quick Debug Commands

```bash
# Run specific test
npm test -- -t "TEST 13"

# Run concurrency tests only
npm test -- -t "Concurrency"

# Run with verbose output
npm test -- --verbose

# Check database state
psql -U postgres -d flight_booking -c "SELECT id, available_seats FROM flights LIMIT 5"
```

### What Each Failure Means

**Tests 1-6 fail**: Input validation or query issues
**Tests 7-11 fail**: Basic validation missing
**Tests 12-16 fail**: ⚠️ RACE CONDITIONS - need transactions + FOR UPDATE
**Tests 17-18 fail**: Connection management issues
**Tests 19-24 fail**: Data integrity problems

---

## Success Criteria

✅ **Minimum Passing**: Tests 1-16 (search, validation, concurrency)
✅ **Strong Performance**: All 24 tests pass
⭐ **Interview Success**: Tests 12-16 pass (concurrency) + good explanation

Remember: Interviewers care most about:
1. Concurrency handling (Tests 12-16)
2. Clean code
3. Your thought process
4. How you debug failures

Good luck! 🚀

