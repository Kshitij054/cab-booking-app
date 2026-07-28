const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Invoice = sequelize.define('Invoice', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  bookingId: { type: DataTypes.UUID, allowNull: false, unique: true },
  baseFare: { type: DataTypes.FLOAT, defaultValue: 0 },
  distanceFare: { type: DataTypes.FLOAT, defaultValue: 0 },
  timeFare: { type: DataTypes.FLOAT, defaultValue: 0 },
  surgeAmount: { type: DataTypes.FLOAT, defaultValue: 0 },
  cancellationFee: { type: DataTypes.FLOAT, defaultValue: 0 },
  totalAmount: { type: DataTypes.FLOAT, allowNull: false },
  totalDistanceKm: { type: DataTypes.FLOAT, defaultValue: 0 },
  totalTimeMin: { type: DataTypes.FLOAT, defaultValue: 0 },
});

module.exports = Invoice;
