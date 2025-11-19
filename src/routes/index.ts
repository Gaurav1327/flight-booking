import express from 'express';
import healthRouter from './health.route';
import flightRouter from './flight.route';

const router = express.Router();

router.use('/health', healthRouter);
router.use('/flights', flightRouter);

export default router;