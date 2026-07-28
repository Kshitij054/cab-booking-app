const { Op } = require('sequelize');
const Driver = require('../models/Driver');
const Vehicle = require('../models/Vehicle');
const { haversineDistance } = require('./pricingService');

// Global reference to Socket.IO instance (set from server.js)
let io = null;
const setIo = (ioInstance) => { io = ioInstance; };

/**
 * Find the nearest AVAILABLE driver for a given CabType and emit a ride request.
 * excludeDriverIds: array of driver IDs already tried (declined/cancelled).
 */
async function findAndDispatchDriver(booking, cabTypeId, excludeDriverIds = []) {
  try {
    // Find all AVAILABLE drivers who have a vehicle assigned
    const availableDrivers = await Driver.findAll({
      where: {
        status: 'AVAILABLE',
        vehicleId: { [Op.ne]: null },
        id: excludeDriverIds.length ? { [Op.notIn]: excludeDriverIds } : { [Op.ne]: null },
      },
    });

    const matchingDrivers = [];

    for (const driver of availableDrivers) {
      const vehicle = await Vehicle.findByPk(driver.vehicleId);
      // Match by CabType
      if (vehicle && vehicle.cabTypeId === cabTypeId) {
        const dist = haversineDistance(
          booking.pickupLat, booking.pickupLng,
          driver.currentLat, driver.currentLng
        );
        matchingDrivers.push({ driver, dist });
      }
    }

    if (matchingDrivers.length === 0) {
      console.log(`[Matching] No available drivers found for bookingId=${booking.id}`);
      return null;
    }

    // Sort by proximity and pick nearest
    matchingDrivers.sort((a, b) => a.dist - b.dist);
    const nearest = matchingDrivers[0].driver;

    console.log(`[Matching] Dispatching booking ${booking.id} to driver ${nearest.name} (socketId: ${nearest.socketId})`);

    // Emit ride request via Socket.IO if driver is connected
    if (io && nearest.socketId) {
      io.to(nearest.socketId).emit('ride_request', {
        bookingId: booking.id,
        pickupLat: booking.pickupLat,
        pickupLng: booking.pickupLng,
        dropLat: booking.dropLat,
        dropLng: booking.dropLng,
        pickupAddress: booking.pickupAddress,
        dropAddress: booking.dropAddress,
        estimatedPrice: booking.estimatedPrice,
        surgeMultiplier: booking.surgeMultiplierApplied,
      });
    } else {
      console.warn(`[Matching] Driver ${nearest.name} has no active socket — cannot deliver ride request`);
    }

    return nearest;
  } catch (err) {
    console.error('[Matching] Error:', err.message);
    return null;
  }
}

module.exports = { findAndDispatchDriver, setIo };
