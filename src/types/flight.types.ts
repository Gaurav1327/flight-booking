export interface Flight {
  id: string;
  flight_number: string;
  provider: string;
  carrier: string;
  origin: string;
  destination: string;
  departure_date: Date;
  departure_time: string;
  arrival_time: string;
  price: number;
  total_seats: number;
  available_seats: number;
  created_at: Date;
  updated_at: Date;
}

export interface Booking {
  id: string;
  flight_id: string;
  passenger_name: string;
  passenger_email: string;
  seats_booked: number;
  total_price: number;
  booking_status: 'confirmed' | 'cancelled' | 'pending';
  booking_reference: string;
  created_at: Date;
  updated_at: Date;
}

export interface SearchFlightParams {
  origin: string;
  destination: string;
  departure_date: string;
}

export interface BookFlightParams {
  flight_id: string;
  passenger_name: string;
  passenger_email: string;
  seats_booked: number;
}

export interface FlightSearchResponse {
  flights: Flight[];
  cheapest: Flight | null;
}

export interface BookingResponse {
  success: boolean;
  booking?: Booking;
  error?: string;
}

