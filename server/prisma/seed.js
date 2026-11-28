const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const users = [
  { email: 'admin@rallypoint.dev', role: 'ADMIN', name: 'Aarav Admin', skill: 5, bio: 'Platform admin and competitive player.', city: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { email: 'anaya@example.com', role: 'ORGANIZER', name: 'Anaya Sharma', skill: 4, bio: 'Organizer at Jaipur Pickleball Club.', city: 'Jaipur', lat: 26.92, lng: 75.8 },
  { email: 'rohan@example.com', role: 'PLAYER', name: 'Rohan Mehta', skill: 3, bio: 'Weekend warrior, weekday engineer.', city: 'Jaipur', lat: 26.9, lng: 75.77 },
  { email: 'priya@example.com', role: 'PLAYER', name: 'Priya Kulkarni', skill: 3, bio: 'Dinking since 2022.', city: 'Jaipur', lat: 26.93, lng: 75.81 },
  { email: 'kabir@example.com', role: 'PLAYER', name: 'Kabir Singh', skill: 2, bio: 'New to pickleball, hooked already.', city: 'Jaipur', lat: 26.915, lng: 75.76 },
  { email: 'meera@example.com', role: 'PLAYER', name: 'Meera Iyer', skill: 4, bio: 'Tournament player, C-Scheme local.', city: 'Jaipur', lat: 26.905, lng: 75.795 },
  { email: 'dev@example.com', role: 'PLAYER', name: 'Dev Patel', skill: 2, bio: 'Still working on the third shot drop.', city: 'Jaipur', lat: 26.94, lng: 75.78 },
  { email: 'sara@example.com', role: 'PLAYER', name: 'Sara Ali', skill: 1, bio: 'First season - be kind!', city: 'Jaipur', lat: 26.89, lng: 75.82 },
];

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);
  const created = {};
  for (const u of users) {
    created[u.email] = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        email: u.email,
        passwordHash,
        role: u.role,
        profile: {
          create: { displayName: u.name, skillLevel: u.skill, bio: u.bio, city: u.city, lat: u.lat, lng: u.lng },
        },
      },
    });
  }
  const id = (email) => created[email].id;

  const club = await prisma.community.upsert({
    where: { name: 'Jaipur Pickleball Club' },
    update: {},
    create: {
      name: 'Jaipur Pickleball Club',
      description: 'The largest pickleball community in Jaipur. Open play every evening.',
      city: 'Jaipur', lat: 26.9124, lng: 75.7873,
      ownerId: id('anaya@example.com'),
    },
  });

  const crew = await prisma.community.upsert({
    where: { name: 'C-Scheme Morning Crew' },
    update: {},
    create: {
      name: 'C-Scheme Morning Crew',
      description: 'Early birds only. 7 AM games before work.',
      city: 'Jaipur', lat: 26.905, lng: 75.795,
      ownerId: id('rohan@example.com'),
    },
  });

  const join = (communityId, email) =>
    prisma.communityMember.upsert({
      where: { communityId_userId: { communityId, userId: id(email) } },
      update: {},
      create: { communityId, userId: id(email) },
    });

  await join(club.id, 'anaya@example.com');
  await join(club.id, 'rohan@example.com');
  await join(club.id, 'priya@example.com');
  await join(club.id, 'kabir@example.com');
  await join(crew.id, 'rohan@example.com');
  await join(crew.id, 'meera@example.com');

  const day = 24 * 60 * 60 * 1000;
  const at = (days, hour) => {
    const d = new Date(Date.now() + days * day);
    d.setHours(hour, 0, 0, 0);
    return d;
  };

  await prisma.match.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      title: 'Club Open Play - Doubles',
      venue: 'Central Park Courts',
      city: 'Jaipur',
      lat: 26.915, lng: 75.8,
      scheduledAt: at(1, 18),
      durationMin: 120,
      playerLimit: 8,
      creatorId: id('anaya@example.com'),
      communityId: club.id,
      players: {
        create: [
          { userId: id('anaya@example.com') },
          { userId: id('rohan@example.com') },
          { userId: id('priya@example.com') },
        ],
      },
    },
  });

  await prisma.match.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      title: 'Morning Crew - 7 AM Singles',
      venue: 'C-Scheme Courts',
      city: 'Jaipur',
      lat: 26.905, lng: 75.795,
      scheduledAt: at(2, 7),
      durationMin: 90,
      playerLimit: 4,
      creatorId: id('rohan@example.com'),
      communityId: crew.id,
      players: {
        create: [
          { userId: id('rohan@example.com') },
          { userId: id('meera@example.com') },
        ],
      },
    },
  });

  await prisma.match.upsert({
    where: { id: 3 },
    update: {},
    create: {
      id: 3,
      title: 'Casual Saturday Knockaround',
      venue: 'Malviya Nagar Courts',
      city: 'Jaipur',
      lat: 26.86, lng: 75.81,
      scheduledAt: at(3, 17),
      durationMin: 120,
      playerLimit: 6,
      creatorId: id('priya@example.com'),
      players: {
        create: [
          { userId: id('priya@example.com') },
          { userId: id('kabir@example.com') },
        ],
      },
    },
  });

  console.log('Seeded:', { users: users.length, communities: 2, matches: 3 });
  console.log('Login with any demo email + password: password123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
