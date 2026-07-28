const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Driver = sequelize.define('Driver', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  phone: { type: DataTypes.STRING, allowNull: false, unique: true },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  status: {
    type: DataTypes.ENUM('AVAILABLE', 'ON_TRIP', 'OFFLINE'),
    defaultValue: 'OFFLINE',
  },
  currentLat: { type: DataTypes.FLOAT, defaultValue: 0 },
  currentLng: { type: DataTypes.FLOAT, defaultValue: 0 },
  avgRating: { type: DataTypes.FLOAT, defaultValue: 5.0 },
  totalEarnings: { type: DataTypes.FLOAT, defaultValue: 0 },
  vehicleId: { type: DataTypes.UUID, allowNull: true },
  socketId: { type: DataTypes.STRING, allowNull: true },
});

module.exports = Driver;
