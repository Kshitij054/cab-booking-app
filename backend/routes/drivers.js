const express = require('express');
const router = express.Router();
const Driver = require('../models/Driver');
const Vehicle = require('../models/Vehicle');
const CabType = require('../models/CabType');
const authMiddleware = require('../middleware/auth');

// GET /api/v1/drivers/me — Get driver profile + vehicle
router.get('/me', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'DRIVER') return res.status(403).json({ error: 'Driver only' });
    const driver = await Driver.findByPk(req.user.id, {
      attributes: { exclude: ['password', 'socketId'] },
    });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });

    // Manually fetch vehicle + cabType (associations resolved in server.js)
    let vehicleData = null;
    if (driver.vehicleId) {
      const vehicle = await Vehicle.findByPk(driver.vehicleId);
      const cabType = vehicle ? await CabType.findByPk(vehicle.cabTypeId) : null;
      vehicleData = vehicle ? { ...vehicle.toJSON(), cabType: cabType?.toJSON() } : null;
    }

    res.json({ ...driver.toJSON(), vehicle: vehicleData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/v1/drivers/me/status — Toggle AVAILABLE or OFFLINE
router.patch('/me/status', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'DRIVER') return res.status(403).json({ error: 'Driver only' });
    const { status } = req.body;
    if (!['AVAILABLE', 'OFFLINE'].includes(status))
      return res.status(400).json({ error: "Status must be 'AVAILABLE' or 'OFFLINE'" });

    await Driver.update({ status }, { where: { id: req.user.id } });
    res.json({ message: `Status updated to ${status}`, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/v1/drivers/me/earnings — Daily earnings summary
router.get('/me/earnings', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'DRIVER') return res.status(403).json({ error: 'Driver only' });
    const driver = await Driver.findByPk(req.user.id, {
      attributes: ['name', 'totalEarnings', 'avgRating', 'status'],
    });
    if (!driver) return res.status(404).json({ error: 'Driver not found' });
    res.json({
      name: driver.name,
      totalEarnings: driver.totalEarnings,
      avgRating: driver.avgRating,
      status: driver.status,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
