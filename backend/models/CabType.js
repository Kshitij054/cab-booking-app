const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const CabType = sequelize.define('CabType', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false }, // Mini, Sedan, SUV
  capacity: { type: DataTypes.INTEGER, defaultValue: 4 },
  baseFare: { type: DataTypes.FLOAT, allowNull: false },
  perKmRate: { type: DataTypes.FLOAT, allowNull: false },
  perMinRate: { type: DataTypes.FLOAT, allowNull: false },
});

module.exports = CabType;
