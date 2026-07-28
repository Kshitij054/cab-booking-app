const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { Op } = require('sequelize');
const sequelize = require('./db');

// ── Models (must be loaded before associations) ──
const User = require('./models/User');
const Driver = require('./models/Driver');
const Vehicle = require('./models/Vehicle');
const CabType = require('./models/CabType');
const Booking = require('./models/Booking');
const Invoice = require('./models/Invoice');
const Payment = require('./models/Payment');
const Rating = require('./models/Rating');

// ── Sequelize Associations ──
// Vehicle belongs to CabType
Vehicle.belongsTo(CabType, { foreignKey: 'cabTypeId', as: 'cabType' });
CabType.hasMany(Vehicle, { foreignKey: 'cabTypeId' });
// Driver has a Vehicle
Driver.belongsTo(Vehicle, { foreignKey: 'vehicleId', as: 'vehicle' });
// Booking belongs to User, Driver, CabType
Booking.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Booking.belongsTo(Driver, { foreignKey: 'driverId', as: 'driver' });
Booking.belongsTo(CabType, { foreignKey: 'cabTypeId', as: 'cabType' });
// Invoice / Payment / Rating belong to Booking
Invoice.belongsTo(Booking, { foreignKey: 'bookingId' });
Payment.belongsTo(Booking, { foreignKey: 'bookingId' });
Rating.belongsTo(Booking, { foreignKey: 'bookingId' });

// ── Routes ──
const authRoutes = require('./routes/auth');
const cabsRoutes = require('./routes/cabs');
const { router: bookingsRouter, setIo: setBookingsIo } = require('./routes/bookings');
const driversRoutes = require('./routes/drivers');
const invoicesRoutes = require('./routes/invoices');
const paymentsRoutes = require('./routes/payments');
const ratingsRoutes = require('./routes/ratings');

// ── Matching service ──
const { setIo: setMatchingIo } = require('./services/matchingService');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// Global socket maps
global.userSockets = {};   // userId -> socketId
global.driverSockets = {}; // driverId -> socketId

app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../frontend')));

// ── API Routes ──
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/cabs', cabsRoutes);
app.use('/api/v1/bookings', bookingsRouter);
app.use('/api/v1/drivers', driversRoutes);
app.use('/api/v1/invoices', invoicesRoutes);   // Dedicated invoice router
app.use('/api/v1/payments', paymentsRoutes);   // Dedicated payment router
app.use('/api/v1/ratings', ratingsRoutes);

// User profile route (simple, kept inline)
app.get('/api/v1/users/me', require('./middleware/auth'), async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, { attributes: { exclude: ['password'] } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Pass io instance to routes and services
setBookingsIo(io);
setMatchingIo(io);

// ── Socket.IO ──
io.on('connection', (socket) => {
  console.log('🔌 Socket connected:', socket.id);

  // Register user/driver identity so we can route events to them
  socket.on('register', ({ userId, role }) => {
    if (role === 'DRIVER') {
      global.driverSockets[userId] = socket.id;
      Driver.update({ socketId: socket.id }, { where: { id: userId } })
        .then(() => console.log(`🚗 Driver ${userId} registered with socket ${socket.id}`));
    } else {
      global.userSockets[userId] = socket.id;
      console.log(`👤 User ${userId} registered with socket ${socket.id}`);
    }
  });

  // Driver continuously streams live location
  socket.on('driver_location_update', async ({ driverId, lat, lng }) => {
    try {
      await Driver.update({ currentLat: lat, currentLng: lng }, { where: { id: driverId } });

      // Forward to the rider currently booked with this driver
      const activeBooking = await Booking.findOne({
        where: {
          driverId,
          status: { [Op.in]: ['ACCEPTED', 'ARRIVED', 'IN_PROGRESS'] },
        },
      });
      if (activeBooking) {
        const riderSocket = global.userSockets[activeBooking.userId];
        if (riderSocket) io.to(riderSocket).emit('driver_location', { lat, lng });
      }
    } catch (err) {
      console.error('[Location Update Error]', err.message);
    }
  });

  socket.on('disconnect', () => {
    // Clean up in-memory socket maps
    for (const [uid, sid] of Object.entries(global.userSockets)) {
      if (sid === socket.id) { delete global.userSockets[uid]; }
    }
    for (const [did, sid] of Object.entries(global.driverSockets)) {
      if (sid === socket.id) {
        delete global.driverSockets[did];
        Driver.update({ socketId: null }, { where: { id: did } });
      }
    }
    console.log('❌ Socket disconnected:', socket.id);
  });
});

// ── Sync DB & Start Server ──
const PORT = process.env.PORT || 3000;
sequelize.sync({ alter: true }).then(() => {
  console.log('✅ Database synced with associations');
  server.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📱 Rider App:  http://localhost:${PORT}/index.html`);
    console.log(`🚗 Driver App: http://localhost:${PORT}/driver.html\n`);
  });
}).catch((err) => {
  console.error('❌ DB sync error:', err);
});
