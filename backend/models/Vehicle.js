const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Vehicle = sequelize.define('Vehicle', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  licensePlate: { type: DataTypes.STRING, allowNull: false, unique: true },
  make: { type: DataTypes.STRING, allowNull: false },
  model: { type: DataTypes.STRING, allowNull: false },
  color: { type: DataTypes.STRING },
  cabTypeId: { type: DataTypes.UUID, allowNull: false },
});

module.exports = Vehicle;
