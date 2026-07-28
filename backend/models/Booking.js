const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Booking = sequelize.define('Booking', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  driverId: { type: DataTypes.UUID, allowNull: true },
  cabTypeId: { type: DataTypes.UUID, allowNull: false },
  status: {
    type: DataTypes.ENUM(
      'SEARCHING', 'ACCEPTED', 'ARRIVED', 'IN_PROGRESS',
      'COMPLETED', 'CANCELLED_BY_USER', 'CANCELLED_BY_DRIVER'
    ),
    defaultValue: 'SEARCHING',
  },
  pickupLat: { type: DataTypes.FLOAT, allowNull: false },
  pickupLng: { type: DataTypes.FLOAT, allowNull: false },
  dropLat: { type: DataTypes.FLOAT, allowNull: false },
  dropLng: { type: DataTypes.FLOAT, allowNull: false },
  pickupAddress: { type: DataTypes.STRING },
  dropAddress: { type: DataTypes.STRING },
  estimatedPrice: { type: DataTypes.FLOAT },
  surgeMultiplierApplied: { type: DataTypes.FLOAT, defaultValue: 1.0 },
  cancellationReason: { type: DataTypes.STRING },
  cancellationFee: { type: DataTypes.FLOAT, defaultValue: 0 },
});

module.exports = Booking;
