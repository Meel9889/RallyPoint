// Loads/updates the real courts list. Safe for production (upserts only).
const { PrismaClient } = require('@prisma/client');
const { seedCourts } = require('./courts');

const prisma = new PrismaClient();

seedCourts(prisma)
  .then((n) => console.log(`Courts synced: ${n}`))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
