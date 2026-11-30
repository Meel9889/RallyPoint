const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const users = [
  { email: 'admin@rallypoint.dev', role: 'ADMIN', name: 'Meel Admin', skill: 5, bio: 'Platform admin and competitive player.', city: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { email: 'anaya@example.com', role: 'ORGANIZER', name: 'Anaya Sharma', skill: 4, bio: 'Organizer at Jaipur Pickleball Club.', city: 'Jaipur', lat: 26.92, lng: 75.8 },
  { email: 'rohan@example.com', role: 'PLAYER', name: 'Rohan Mehta', skill: 3, bio: 'Weekend warrior, weekday engineer.', city: 'Jaipur', lat: 26.9, lng: 75.77 },
  { email: 'priya@example.com', role: 'PLAYER', name: 'Priya Kulkarni', skill: 3, bio: 'Dinking since 2022.', city: 'Jaipur', lat: 26.93, lng: 75.81 },
  { email: 'kabir@example.com', role: 'PLAYER', name: 'Kabir Singh', skill: 2, bio: 'New to pickleball, hooked already.', city: 'Jaipur', lat: 26.915, lng: 75.76 },
  { email: 'meera@example.com', role: 'PLAYER', name: 'Meera Iyer', skill: 4, bio: 'Tournament player, C-Scheme local.', city: 'Jaipur', lat: 26.905, lng: 75.795 },
  { email: 'dev@example.com', role: 'PLAYER', name: 'Dev Patel', skill: 2, bio: 'Still working on the third shot drop.', city: 'Jaipur', lat: 26.94, lng: 75.78 },
  { email: 'sara@example.com', role: 'PLAYER', name: 'Sara Ali', skill: 1, bio: 'First season - be kind!', city: 'Jaipur', lat: 26.89, lng: 75.82 },
];

async function main() {
  const courtCount = await require('./courts').seedCourts(prisma);
  console.log('Courts synced:', courtCount);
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
    update: { scheduledAt: at(1, 18), status: 'OPEN' },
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
    update: { scheduledAt: at(2, 7), status: 'OPEN' },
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
    update: { scheduledAt: at(3, 17), status: 'OPEN' },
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

  // A few more demo games spread over the next ~10 days (re-running the seed
  // moves every demo game forward again, so the calendar never goes stale).
  const extra = [
    { id: 4, title: 'Sunrise Dinks', venue: 'Vaishali Nagar Courts', lat: 26.911, lng: 75.743, days: 4, hour: 6, durationMin: 90, playerLimit: 4, creator: 'meera@example.com', players: ['meera@example.com', 'dev@example.com'] },
    { id: 5, title: 'After-work Doubles', venue: 'Raja Park Courts', lat: 26.893, lng: 75.826, days: 5, hour: 19, durationMin: 90, playerLimit: 4, creator: 'anaya@example.com', communityId: club.id, players: ['anaya@example.com', 'sara@example.com', 'kabir@example.com', 'dev@example.com'] },
    { id: 6, title: 'Beginner Clinic Rally', venue: 'Mansarovar Sports Complex', lat: 26.85, lng: 75.765, days: 6, hour: 10, durationMin: 120, playerLimit: 8, creator: 'anaya@example.com', communityId: club.id, players: ['anaya@example.com', 'sara@example.com'] },
    { id: 7, title: 'Late Night Pickle', venue: 'C-Scheme Courts', lat: 26.905, lng: 75.795, days: 8, hour: 21, durationMin: 90, playerLimit: 4, creator: 'rohan@example.com', communityId: crew.id, players: ['rohan@example.com'] },
    { id: 8, title: 'Weekend Ladder', venue: 'Central Park Courts', lat: 26.915, lng: 75.8, days: 10, hour: 8, durationMin: 150, playerLimit: 8, creator: 'meera@example.com', players: ['meera@example.com', 'priya@example.com', 'rohan@example.com'] },
  ];
  for (const m of extra) {
    const status = m.players.length >= m.playerLimit ? 'FULL' : 'OPEN';
    await prisma.match.upsert({
      where: { id: m.id },
      update: { scheduledAt: at(m.days, m.hour), status },
      create: {
        id: m.id,
        title: m.title,
        venue: m.venue,
        city: 'Jaipur',
        lat: m.lat,
        lng: m.lng,
        scheduledAt: at(m.days, m.hour),
        durationMin: m.durationMin,
        playerLimit: m.playerLimit,
        status,
        creatorId: id(m.creator),
        communityId: m.communityId ?? null,
        players: { create: m.players.map((email) => ({ userId: id(email) })) },
      },
    });
  }

  // Tag the hand-written games as demo data and give them skill levels.
  await prisma.match.updateMany({ where: { id: { lte: 8 } }, data: { demo: true } });
  const handLevels = { 2: 'INTERMEDIATE', 3: 'BEGINNER', 4: 'INTERMEDIATE', 6: 'BEGINNER', 8: 'ADVANCED' };
  for (const [mid, level] of Object.entries(handLevels)) {
    await prisma.match.update({ where: { id: Number(mid) }, data: { level } });
  }

  // ---- Generated demo schedule (what the landing + Discover calendars show)
  // Two weeks of Morning / Afternoon / Evening games around Jaipur. Stable for
  // a given date, and regenerated on every seed run so it never goes stale.
  // Anaya (the demo login) is kept out so she can join anything.
  await prisma.match.deleteMany({ where: { demo: true, id: { gt: 8 } } });

  const mulberry32 = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const DEMO_VENUES = [
    { venue: 'Central Park Courts', lat: 26.915, lng: 75.8 },
    { venue: 'C-Scheme Courts', lat: 26.905, lng: 75.795 },
    { venue: 'Malviya Nagar Courts', lat: 26.86, lng: 75.81 },
    { venue: 'Vaishali Nagar Courts', lat: 26.911, lng: 75.743 },
    { venue: 'Raja Park Courts', lat: 26.893, lng: 75.826 },
    { venue: 'Mansarovar Sports Complex', lat: 26.85, lng: 75.765 },
  ];
  const FORMATS = [
    { name: 'Doubles', limit: 4 },
    { name: 'Doubles', limit: 4 },
    { name: 'Singles', limit: 2 },
    { name: 'Open Play', limit: 8 },
  ];
  const LEVELS = ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
  const DAY_PARTS = [
    { from: 6, to: 10, names: ['Sunrise', 'Morning', 'Early Bird'] },
    { from: 12, to: 16, names: ['Lunchtime', 'Afternoon', 'Midday'] },
    { from: 17, to: 21, names: ['After-work', 'Evening', 'Twilight'] },
  ];
  const POOL = ['rohan@example.com', 'priya@example.com', 'kabir@example.com', 'meera@example.com', 'dev@example.com', 'sara@example.com', 'admin@rallypoint.dev'];
  const pick = (rng, list) => list[Math.floor(rng() * list.length)];

  let generated = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let d = 0; d < 14; d++) {
    const date = new Date(today);
    date.setDate(today.getDate() + d);
    const rng = mulberry32(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate());
    for (const part of DAY_PARTS) {
      for (let min = part.from * 60; min < part.to * 60; min += 30) {
        if (rng() >= 0.35) continue;
        const start = new Date(date);
        start.setHours(Math.floor(min / 60), min % 60, 0, 0);
        if (start.getTime() < Date.now() + 60 * 60 * 1000) continue; // not in the past
        const format = pick(rng, FORMATS);
        const place = pick(rng, DEMO_VENUES);
        const joined = Math.min(POOL.length, 1 + Math.floor(rng() * format.limit));
        const offset = Math.floor(rng() * POOL.length);
        const players = Array.from({ length: joined }, (_, i) => POOL[(offset + i) % POOL.length]);
        await prisma.match.create({
          data: {
            title: `${pick(rng, part.names)} ${format.name}`,
            venue: place.venue,
            city: 'Jaipur',
            lat: place.lat,
            lng: place.lng,
            scheduledAt: start,
            durationMin: pick(rng, [60, 90, 120]),
            playerLimit: format.limit,
            status: joined >= format.limit ? 'FULL' : 'OPEN',
            level: pick(rng, LEVELS),
            demo: true,
            creatorId: id(players[0]),
            players: { create: players.map((email) => ({ userId: id(email) })) },
          },
        });
        generated++;
      }
    }
  }

  // Rows above were inserted with explicit ids, which doesn't advance
  // Postgres' id sequences - move them past the max so app-created rows
  // don't collide with the seed.
  for (const table of ['User', 'Profile', 'Community', 'CommunityMember', 'Match', 'MatchPlayer']) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), GREATEST((SELECT MAX(id) FROM "${table}"), 1))`
    );
  }

  console.log('Seeded:', { users: users.length, communities: 2, matches: 3 + extra.length + generated });
  console.log('Login with any demo email + password: password123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
