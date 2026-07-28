const express = require('express');
const router = express.Router();
const Rating = require('../models/Rating');
const Driver = require('../models/Driver');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/auth');

// POST /api/v1/ratings
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { booking_id, score, comment } = req.body;
    if (!booking_id || !score) return res.status(400).json({ error: 'booking_id and score required' });

    const booking = await Booking.findByPk(booking_id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.status !== 'COMPLETED') return res.status(400).json({ error: 'Can only rate completed trips' });

    const isUser = req.user.role === 'USER';
    const givenBy = req.user.id;
    const givenTo = isUser ? booking.driverId : booking.userId;
    const givenByRole = isUser ? 'USER' : 'DRIVER';

    // Check not already rated
    const existing = await Rating.findOne({ where: { bookingId: booking_id, givenBy } });
    if (existing) return res.status(409).json({ error: 'Already rated this trip' });

    const rating = await Rating.create({ bookingId: booking_id, givenBy, givenTo, givenByRole, score, comment });

    // Update driver avg rating
    if (isUser && booking.driverId) {
      const allRatings = await Rating.findAll({ where: { givenTo: booking.driverId, givenByRole: 'USER' } });
      const avg = allRatings.reduce((sum, r) => sum + r.score, 0) / allRatings.length;
      await Driver.update({ avgRating: parseFloat(avg.toFixed(2)) }, { where: { id: booking.driverId } });
    }

    res.status(201).json(rating);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
