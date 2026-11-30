// Pickleball courts shown in the "New match" form.
//
// NOTE: names and the `address` line were taken from a public listing of
// Jaipur pickleball courts. The address line is the listing's description,
// not a verified street address, and every court uses the Jaipur city-centre
// coordinates for now. Replace both with real Google Places data when the
// Maps integration lands (just edit this list and re-run `npm run db:courts`).

const JAIPUR = { state: 'Rajasthan', city: 'Jaipur', lat: 26.9124, lng: 75.7873 };

const courts = [
  { name: 'Jaipur Pickle Ball Club', address: 'Jaipur Pickle Ball Club, Jaipur' },
  { name: 'Theory Of Sports (TOS)', address: 'Theory Of Sports (TOS) | Premium Cricket, Football & Pickleball, Jaipur' },
  { name: 'PickleBolt Club', address: 'PICKLEBOLT CLUB | Pickleball Court | Jaipur, Jaipur' },
  { name: 'The Pickle Pop (DSA Pickleball)', address: 'The Pickle Pop, Jaipur' },
  { name: 'DSA Pickleball', address: 'DSA Pickleball, Jaipur' },
  { name: 'Courtside - The Pickleball Club', address: 'Courtside - The Pickleball Club, Jaipur' },
  { name: 'Zest Pickleball', address: 'Zest Pickleball, Jaipur' },
  { name: 'Pickle Park', address: 'Pickle park, Jaipur' },
  { name: 'ARV Pickleball', address: 'ARV Pickleball, Jaipur' },
  { name: 'Pickle Paddle', address: 'Pickle paddle, Jaipur' },
  { name: "Pick'A Ball", address: "PICK'A BALL | Pickleball Court | Jaipur, Jaipur" },
  { name: 'Pickle Pavillion', address: 'Pickle Pavillion Sports Centre, Jaipur' },
  { name: 'Pickle Brew Paddle', address: 'Pickle Brew Paddle, Jaipur' },
  { name: 'Pickle Tickle', address: 'Pickle Tickle - A Premium Pickle ball court, Jaipur' },
  { name: 'Pickle Pro Club', address: 'Pickle Pro Club, Jaipur' },
  { name: 'Court Culture', address: 'WP8H+FHW, Jaipur' },
  { name: 'Sai Courts', address: 'Sai Courts - Pickleball courts, Jaipur' },
  { name: 'Pickle King', address: 'Pickle King, Jaipur' },
  { name: "Let's Pickl", address: 'Lets Pickl, Jaipur' },
].map((c) => ({ ...JAIPUR, ...c }));

// Idempotent: safe to run on every deploy.
async function seedCourts(prisma) {
  for (const c of courts) {
    await prisma.court.upsert({
      where: { name_city: { name: c.name, city: c.city } },
      update: { address: c.address, state: c.state, lat: c.lat, lng: c.lng },
      create: c,
    });
  }
  return courts.length;
}

module.exports = { courts, seedCourts };
