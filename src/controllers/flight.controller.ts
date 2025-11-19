import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getPool } from '../config/database';
import { SearchFlightParams, BookFlightParams } from '../types/flight.types';

/**
 *     // TODO: Input validation
    // - Check if all required fields are present
    // - Validate airport codes (3 letters, uppercase)
    // - Validate date format (YYYY-MM-DD)
    // - Check if date is not in the past

    // TODO: Query database
    // - Find all flights matching the criteria
    // - Order by price to find cheapest
    // - Include only flights with available seats

    // TODO: Return response
    // - Return array of flights
    // - Include the cheapest flight separately
    // - Handle case where no flights are found

 * Search for flights and return the cheapest option
 * 
 * TODO: Implement the following logic:
 * 1. Validate input parameters (origin, destination, departure_date)
 * 2. Query the database for matching flights
 * 3. Find the cheapest flight among the results
 * 4. Handle edge cases (no flights found, invalid date format, etc.)
 */
export const searchFlights = async (req: Request, res: Response): Promise<void> => {
  try {
    const { origin, destination, departure_date } = req.query as unknown as SearchFlightParams;


    res.status(501).json({
      error: 'Not implemented',
      message: 'You need to implement the searchFlights function',
    });
  } catch (error) {
    console.error('Error searching flights:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while searching for flights',
    });
  }
};

/**
 * Book a flight
 * 
 * TODO: Implement the following logic:
 * 1. Validate input parameters (flight_id, passenger details, seats_booked)
 * 2. Use a transaction to ensure atomicity
 * 3. Check if flight exists and has enough available seats
 * 4. Update the available seats (handle race conditions!)
 * 5. Create a booking record
 * 6. Generate a unique booking reference
 * 7. Handle concurrency issues properly
 * 
 * CRITICAL: This function must handle concurrent bookings correctly!
 * Consider the following scenarios:
 * - Multiple users booking the same flight simultaneously
 * - Overbooking prevention
 * - Database deadlocks
 * - Transaction isolation levels
 * - Row-level locking
 */
export const bookFlight = async (req: Request, res: Response): Promise<void> => {
  try {
    const { flight_id, passenger_name, passenger_email, seats_booked } = req.body as BookFlightParams;

    // TODO: Input validation
    // - Check if all required fields are present
    // - Validate email format
    // - Validate seats_booked is a positive integer
    // - Validate passenger_name is not empty

    // TODO: Start a database transaction
    // - Use BEGIN, COMMIT, ROLLBACK appropriately
    // - Handle transaction failures

    // TODO: Lock the flight row to prevent race conditions
    // - Use SELECT ... FOR UPDATE
    // - Check if flight exists
    // - Check if enough seats are available

    // TODO: Update available seats
    // - Decrement available_seats by seats_booked
    // - Ensure available_seats doesn't go negative

    // TODO: Create booking record
    // - Generate unique booking ID
    // - Generate unique booking reference
    // - Calculate total price
    // - Insert booking into database

    // TODO: Commit transaction and return success response
    // - Return booking details including booking reference

    res.status(501).json({
      error: 'Not implemented',
      message: 'You need to implement the bookFlight function',
    });
  } catch (error) {
    console.error('Error booking flight:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: 'An error occurred while booking the flight',
    });
  }
};

