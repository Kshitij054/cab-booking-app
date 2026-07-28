const { DataTypes } = require('sequelize');
const sequelize = require('../db');

const Rating = sequelize.define('Rating', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  bookingId: { type: DataTypes.UUID, allowNull: false },
  givenBy: { type: DataTypes.UUID, allowNull: false },
  givenTo: { type: DataTypes.UUID, allowNull: false },
  givenByRole: { type: DataTypes.ENUM('USER', 'DRIVER'), allowNull: false },
  score: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
  comment: { type: DataTypes.TEXT },
});

module.exports = Rating;
