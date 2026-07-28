const Booking = require('../models/Booking');
const Driver = require('../models/Driver');
const CabType = require('../models/CabType');

// Haversine formula to compute distance in km between two lat/lng coords
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Surge Pricing: ratio of demand (active searches) to supply (available drivers).
 * Multiplier caps at 3.0x
 */
async function getSurgeMultiplier(pickupLat, pickupLng) {
  const activeSearches = await Booking.count({ where: { status: 'SEARCHING' } });
  const availableDrivers = await Driver.count({ where: { status: 'AVAILABLE' } });

  if (availableDrivers === 0) return 2.5; // No drivers at all
  const ratio = (activeSearches + 1) / availableDrivers;
  if (ratio > 2.5) return 3.0;
  if (ratio > 2.0) return 2.0;
  if (ratio > 1.5) return 1.5;
  if (ratio > 1.0) return 1.2;
  return 1.0;
}

/**
 * Calculate fare for a route given a CabType and surge multiplier.
 */
function calculateFare(cabType, distanceKm, timeMin, surgeMultiplier) {
  const base = cabType.baseFare;
  const distFare = distanceKm * cabType.perKmRate;
  const timeFare = timeMin * cabType.perMinRate;
  const subtotal = base + distFare + timeFare;
  const surgeAmount = subtotal * (surgeMultiplier - 1);
  const total = subtotal + surgeAmount;
  return { base, distFare, timeFare, surgeAmount, total: parseFloat(total.toFixed(2)) };
}

module.exports = { getSurgeMultiplier, calculateFare, haversineDistance };
