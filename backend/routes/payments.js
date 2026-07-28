const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
const authMiddleware = require('../middleware/auth');

// POST /api/v1/payments/webhook — MUST be defined BEFORE /:booking_id to avoid conflict
router.post('/webhook', async (req, res) => {
  try {
    const { payment_id, status } = req.body;
    await Payment.update({ status }, { where: { id: payment_id } });
    res.json({ received: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/v1/payments — Initiate payment for a completed booking
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { booking_id, method } = req.body;
    if (!booking_id || !method) return res.status(400).json({ error: 'booking_id and method are required' });

    const validMethods = ['CARD', 'CASH', 'UPI'];
    if (!validMethods.includes(method)) return res.status(400).json({ error: `method must be one of: ${validMethods.join(', ')}` });

    const booking = await Booking.findByPk(booking_id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.status !== 'COMPLETED') return res.status(400).json({ error: 'Can only pay for completed bookings' });

    // Prevent duplicate payments
    const existingPayment = await Payment.findOne({ where: { bookingId: booking_id, status: 'SUCCESS' } });
    if (existingPayment) return res.status(409).json({ error: 'This booking is already paid' });

    const invoice = await Invoice.findOne({ where: { bookingId: booking_id } });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found for this booking' });

    // Simulate payment — CASH always succeeds, CARD/UPI has 95% success rate
    const success = method === 'CASH' ? true : Math.random() > 0.05;
    const payment = await Payment.create({
      bookingId: booking_id,
      invoiceId: invoice.id,
      amount: invoice.totalAmount,
      method,
      status: success ? 'SUCCESS' : 'FAILED',
    });

    res.status(201).json({
      paymentId: payment.id,
      status: payment.status,
      amount: payment.amount,
      method,
      message: success ? 'Payment successful' : 'Payment failed. Please try again.',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/v1/payments/:booking_id — Get payment status for a booking
router.get('/:booking_id', authMiddleware, async (req, res) => {
  try {
    const payment = await Payment.findOne({
      where: { bookingId: req.params.booking_id },
      order: [['createdAt', 'DESC']],
    });
    if (!payment) return res.status(404).json({ error: 'No payment found for this booking' });
    res.json(payment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
