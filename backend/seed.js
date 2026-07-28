const sequelize = require('./db');
const bcrypt = require('bcryptjs');
const CabType = require('./models/CabType');
const Vehicle = require('./models/Vehicle');
const Driver = require('./models/Driver');
const User = require('./models/User');

async function seed() {
  await sequelize.sync({ alter: true });
  console.log('🌱 Seeding database...');

  // Cab Types
  const [mini] = await CabType.findOrCreate({ where: { name: 'Mini' }, defaults: { baseFare: 30, perKmRate: 8, perMinRate: 1.5, capacity: 4 } });
  const [sedan] = await CabType.findOrCreate({ where: { name: 'Sedan' }, defaults: { baseFare: 50, perKmRate: 12, perMinRate: 2, capacity: 4 } });
  const [suv] = await CabType.findOrCreate({ where: { name: 'SUV' }, defaults: { baseFare: 80, perKmRate: 18, perMinRate: 3, capacity: 6 } });
  console.log('✅ CabTypes seeded');

  // Vehicles
  const [v1] = await Vehicle.findOrCreate({ where: { licensePlate: 'KA01AB1234' }, defaults: { make: 'Maruti', model: 'Alto', color: 'White', cabTypeId: mini.id } });
  const [v2] = await Vehicle.findOrCreate({ where: { licensePlate: 'MH02CD5678' }, defaults: { make: 'Honda', model: 'City', color: 'Silver', cabTypeId: sedan.id } });
  const [v3] = await Vehicle.findOrCreate({ where: { licensePlate: 'DL03EF9012' }, defaults: { make: 'Toyota', model: 'Innova', color: 'Black', cabTypeId: suv.id } });
  console.log('✅ Vehicles seeded');

  // Drivers
  const hash = await bcrypt.hash('driver123', 10);
  const [d1] = await Driver.findOrCreate({
    where: { email: 'ravi@driver.com' },
    defaults: { name: 'Ravi Kumar', phone: '9876543210', password: hash, status: 'AVAILABLE', currentLat: 12.9716, currentLng: 77.5946, vehicleId: v1.id },
  });
  const [d2] = await Driver.findOrCreate({
    where: { email: 'suresh@driver.com' },
    defaults: { name: 'Suresh Singh', phone: '9876543211', password: hash, status: 'AVAILABLE', currentLat: 12.9720, currentLng: 77.5960, vehicleId: v2.id },
  });
  const [d3] = await Driver.findOrCreate({
    where: { email: 'amit@driver.com' },
    defaults: { name: 'Amit Sharma', phone: '9876543212', password: hash, status: 'AVAILABLE', currentLat: 12.9700, currentLng: 77.5930, vehicleId: v3.id },
  });
  console.log('✅ Drivers seeded');

  // Demo User
  const userHash = await bcrypt.hash('user123', 10);
  await User.findOrCreate({
    where: { email: 'demo@user.com' },
    defaults: { name: 'Demo User', phone: '9123456789', password: userHash },
  });
  console.log('✅ Demo User seeded');

  console.log('\n🎉 Seed complete!');
  console.log('📌 Demo Credentials:');
  console.log('   User  → email: demo@user.com   | password: user123');
  console.log('   Driver→ email: ravi@driver.com  | password: driver123');
  console.log('   Driver→ email: suresh@driver.com| password: driver123');
  console.log('   Driver→ email: amit@driver.com  | password: driver123');
  process.exit(0);
}

seed().catch((err) => { console.error(err); process.exit(1); });
