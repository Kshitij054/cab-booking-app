const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const Invoice = require('../models/Invoice');
const Driver = require('../models/Driver');
const User = require('../models/User');
const CabType = require('../models/CabType');
const Vehicle = require('../models/Vehicle');
const authMiddleware = require('../middleware/auth');
const { getSurgeMultiplier, haversineDistance, calculateFare } = require('../services/pricingService');
const { findAndDispatchDriver } = require('../services/matchingService');

let io = null;
const setIo = (ioInstance) => { io = ioInstance; };

// POST /api/v1/bookings — Create booking
router.post('/', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'USER') return res.status(403).json({ error: 'Only users can create bookings' });

    const { cab_type_id, pickup_lat, pickup_lng, drop_lat, drop_lng, pickup_address, drop_address } = req.body;
    const distanceKm = haversineDistance(pickup_lat, pickup_lng, drop_lat, drop_lng);
    const timeMin = (distanceKm / 30) * 60;
    const surge = await getSurgeMultiplier(pickup_lat, pickup_lng);
    const cabType = await CabType.findByPk(cab_type_id);
    if (!cabType) return res.status(404).json({ error: 'CabType not found' });

    const fare = calculateFare(cabType, distanceKm, timeMin, surge);

    const booking = await Booking.create({
      userId: req.user.id,
      cabTypeId: cab_type_id,
      pickupLat: pickup_lat,
      pickupLng: pickup_lng,
      dropLat: drop_lat,
      dropLng: drop_lng,
      pickupAddress: pickup_address || 'Pickup Location',
      dropAddress: drop_address || 'Drop Location',
      estimatedPrice: fare.total,
      surgeMultiplierApplied: surge,
      status: 'SEARCHING',
    });

    // Trigger matching engine
    findAndDispatchDriver(booking, cab_type_id, []);

    res.status(201).json({
      bookingId: booking.id,
      status: booking.status,
      estimatedPrice: fare.total,
      surgeMultiplier: surge,
      isSurge: surge > 1.0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/v1/bookings/history
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const where = req.user.role === 'DRIVER' ? { driverId: req.user.id } : { userId: req.user.id };
    const bookings = await Booking.findAll({ where, order: [['createdAt', 'DESC']], limit: 20 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/v1/bookings/:id
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });

    let driverInfo = null;
    if (booking.driverId) {
      const driver = await Driver.findByPk(booking.driverId, {
        attributes: ['id', 'name', 'phone', 'vehicleId', 'currentLat', 'currentLng', 'avgRating'],
      });
      const vehicle = driver?.vehicleId ? await Vehicle.findByPk(driver.vehicleId) : null;
      driverInfo = { ...driver?.toJSON(), vehicle: vehicle?.toJSON() };
    }

    res.json({ ...booking.toJSON(), driver: driverInfo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/v1/bookings/:id/cancel
router.post('/:id/cancel', authMiddleware, async (req, res) => {
  try {
    const booking = await Booking.findByPk(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (['COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_DRIVER'].includes(booking.status))
      return res.status(400).json({ error: 'Booking already ended' });

    // Charge cancellation fee if driver already accepted
    let cancellationFee = 0;
    if (['ACCEPTED', 'ARRIVED'].includes(booking.status)) {
      cancellationFee = 50; // Flat cancellation fee
      if (req.user.role === 'USER') {
        await User.increment('outstandingBalance', { by: cancellationFee, where: { id: req.user.id } });
      }
    }

    const cancelStatus = req.user.role === 'DRIVER' ? 'CANCELLED_BY_DRIVER' : 'CANCELLED_BY_USER';
    await booking.update({ status: cancelStatus, cancellationReason: req.body.reason || '', cancellationFee });

    // Free up the driver
    if (booking.driverId) {
      const driver = await Driver.findByPk(booking.driverId);
      await driver.update({ status: 'AVAILABLE' });
      // Notify rider of cancellation if driver cancelled
      if (req.user.role === 'DRIVER' && io) {
        const riderSocket = global.userSockets?.[booking.userId];
        if (riderSocket) io.to(riderSocket).emit('booking_cancelled', { bookingId: booking.id, reason: req.body.reason });
      }
    }

    // Re-match if driver cancelled
    if (req.user.role === 'DRIVER' && booking.userId) {
      await booking.update({ status: 'SEARCHING', driverId: null });
      const updatedBooking = await Booking.findByPk(booking.id);
      findAndDispatchDriver(updatedBooking, updatedBooking.cabTypeId, [req.user.id]);
      return res.json({ message: 'Re-matching rider with another driver', cancellationFee });
    }

    res.json({ message: 'Booking cancelled', cancellationFee });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/v1/bookings/:id/accept
router.post('/:id/accept', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'DRIVER') return res.status(403).json({ error: 'Only drivers can accept' });
    const booking = await Booking.findByPk(req.params.id);
    if (!booking || booking.status !== 'SEARCHING') return res.status(400).json({ error: 'Booking unavailable' });

    await booking.update({ status: 'ACCEPTED', driverId: req.user.id });
    await Driver.update({ status: 'ON_TRIP' }, { where: { id: req.user.id } });

    // Notify rider
    if (io) {
      const riderSocket = global.userSockets?.[booking.userId];
      const driver = await Driver.findByPk(req.user.id, { attributes: ['id', 'name', 'phone', 'currentLat', 'currentLng', 'avgRating'] });
      if (riderSocket) io.to(riderSocket).emit('driver_assigned', { bookingId: booking.id, driver });
    }

    res.json({ message: 'Booking accepted', bookingId: booking.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/v1/bookings/:id/decline
router.post('/:id/decline', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'DRIVER') return res.status(403).json({ error: 'Only drivers can decline' });
    const booking = await Booking.findByPk(req.params.id);
    if (!booking || booking.status !== 'SEARCHING') return res.status(400).json({ error: 'Booking unavailable' });

    // Re-match excluding this driver
    findAndDispatchDriver(booking, booking.cabTypeId, [req.user.id]);
    res.json({ message: 'Declined, re-matching with another driver' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/v1/bookings/:id/status
router.post('/:id/status', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'DRIVER') return res.status(403).json({ error: 'Only drivers can update status' });
    const { status } = req.body;
    const allowed = ['ARRIVED', 'IN_PROGRESS', 'COMPLETED'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

    const booking = await Booking.findByPk(req.params.id);
    if (!booking || booking.driverId !== req.user.id) return res.status(403).json({ error: 'Not your booking' });

    await booking.update({ status });

    // Notify rider of status change
    if (io) {
      const riderSocket = global.userSockets?.[booking.userId];
      if (riderSocket) io.to(riderSocket).emit('booking_status_update', { bookingId: booking.id, status });
    }

    // Auto-generate invoice on COMPLETED
    if (status === 'COMPLETED') {
      const cabType = await CabType.findByPk(booking.cabTypeId);
      const distanceKm = haversineDistance(booking.pickupLat, booking.pickupLng, booking.dropLat, booking.dropLng);
      const timeMin = (distanceKm / 30) * 60;
      const fare = calculateFare(cabType, distanceKm, timeMin, booking.surgeMultiplierApplied);

      const invoice = await Invoice.create({
        bookingId: booking.id,
        baseFare: fare.base,
        distanceFare: fare.distFare,
        timeFare: fare.timeFare,
        surgeAmount: fare.surgeAmount,
        totalAmount: fare.total,
        totalDistanceKm: parseFloat(distanceKm.toFixed(2)),
        totalTimeMin: parseFloat(timeMin.toFixed(2)),
      });

      // Update driver earnings & reset status
      await Driver.increment('totalEarnings', { by: fare.total * 0.8, where: { id: req.user.id } });
      await Driver.update({ status: 'AVAILABLE' }, { where: { id: req.user.id } });

      if (io) {
        const riderSocket = global.userSockets?.[booking.userId];
        if (riderSocket) io.to(riderSocket).emit('trip_completed', { bookingId: booking.id, invoice });
      }
    }

    res.json({ message: `Status updated to ${status}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { router, setIo };
