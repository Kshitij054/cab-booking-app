const express = require('express');
const router = express.Router();
const CabType = require('../models/CabType');
const { getSurgeMultiplier, haversineDistance, calculateFare } = require('../services/pricingService');
const authMiddleware = require('../middleware/auth');

// GET /api/v1/cabs/estimate
router.get('/estimate', authMiddleware, async (req, res) => {
  try {
    const { pickup_lat, pickup_lng, drop_lat, drop_lng } = req.query;
    if (!pickup_lat || !pickup_lng || !drop_lat || !drop_lng)
      return res.status(400).json({ error: 'pickup_lat, pickup_lng, drop_lat, drop_lng are required' });

    const pLat = parseFloat(pickup_lat);
    const pLng = parseFloat(pickup_lng);
    const dLat = parseFloat(drop_lat);
    const dLng = parseFloat(drop_lng);

    const distanceKm = haversineDistance(pLat, pLng, dLat, dLng);
    const timeMin = (distanceKm / 30) * 60; // Assume avg 30km/h in city
    const surgeMultiplier = await getSurgeMultiplier(pLat, pLng);
    const cabTypes = await CabType.findAll();

    const estimates = cabTypes.map((ct) => {
      const fare = calculateFare(ct, distanceKm, timeMin, surgeMultiplier);
      return {
        cabTypeId: ct.id,
        name: ct.name,
        capacity: ct.capacity,
        estimatedPrice: fare.total,
        surgeMultiplier,
        distanceKm: parseFloat(distanceKm.toFixed(2)),
        etaMin: Math.ceil(timeMin),
        isSurge: surgeMultiplier > 1.0,
      };
    });

    res.json({ estimates, surgeMultiplier });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
