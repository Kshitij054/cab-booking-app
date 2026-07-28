const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const authMiddleware = require('../middleware/auth');

// GET /api/v1/invoices/:booking_id — Get fare breakdown for a booking
router.get('/:booking_id', authMiddleware, async (req, res) => {
  try {
    const invoice = await Invoice.findOne({ where: { bookingId: req.params.booking_id } });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found. Trip may not be completed yet.' });
    res.json(invoice);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
