import express, { Request, Response } from 'express';
import { searchFlights, bookFlight } from '../controllers/flight.controller';

const router = express.Router();

/**
 * GET /api/v1/flights/search
 * Search for flights based on origin, destination, and departure date
 * Query params:
 *   - origin: string (3-letter airport code)
 *   - destination: string (3-letter airport code)
 *   - departure_date: string (YYYY-MM-DD format)
 */
router.get('/search', searchFlights);

/**
 * POST /api/v1/flights/book
 * Book a flight
 * Body:
 *   - flight_id: string
 *   - passenger_name: string
 *   - passenger_email: string
 *   - seats_booked: number
 */
router.post('/book', bookFlight);

export default router;

