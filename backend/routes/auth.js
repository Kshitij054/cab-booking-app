const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Driver = require('../models/Driver');
const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'cab_booking_secret_2024';

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, phone, email, password, role } = req.body;
    if (!name || !phone || !email || !password || !role)
      return res.status(400).json({ error: 'All fields required' });

    const hashed = await bcrypt.hash(password, 10);

    if (role === 'DRIVER') {
      const existing = await Driver.findOne({ where: { email } });
      if (existing) return res.status(409).json({ error: 'Driver already exists' });
      const driver = await Driver.create({ name, phone, email, password: hashed });
      const token = jwt.sign({ id: driver.id, role: 'DRIVER' }, JWT_SECRET, { expiresIn: '7d' });
      return res.status(201).json({ token, role: 'DRIVER', id: driver.id, name: driver.name });
    } else {
      const existing = await User.findOne({ where: { email } });
      if (existing) return res.status(409).json({ error: 'User already exists' });
      const user = await User.create({ name, phone, email, password: hashed });
      const token = jwt.sign({ id: user.id, role: 'USER' }, JWT_SECRET, { expiresIn: '7d' });
      return res.status(201).json({ token, role: 'USER', id: user.id, name: user.name });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    const Model = role === 'DRIVER' ? Driver : User;
    const record = await Model.findOne({ where: { email } });
    if (!record) return res.status(404).json({ error: 'Account not found' });

    const valid = await bcrypt.compare(password, record.password);
    if (!valid) return res.status(401).json({ error: 'Invalid password' });

    const token = jwt.sign({ id: record.id, role: role === 'DRIVER' ? 'DRIVER' : 'USER' }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, role: role === 'DRIVER' ? 'DRIVER' : 'USER', id: record.id, name: record.name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
