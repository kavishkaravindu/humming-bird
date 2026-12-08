// First start after the upgrade:
//  1. Moves bookings to the new statuses (REQUESTED / DEPOSIT_PENDING -> PENDING).
//  2. Creates customer records from existing bookings.
//  3. If the catalog is empty, fills it with what the website and booking
//     engine showed until now (frontend/src/data/hotelData.ts), and copies those
//     photos into uploads/seed so they can be managed in the dashboard.
// Every step only runs when needed, so it is safe on every start.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Booking } from '../models/Booking.js';
import { Customer } from '../models/ops.js';
import { RoomType, Package, Service, Venue, MenuItem, GalleryImage, SiteDoc } from '../models/catalog.js';
import { UPLOAD_DIR } from './uploads.js';
import { upsertCustomer } from './records.js';
import { invalidateCatalog } from './catalog-store.js';

const FRONTEND = process.env.FRONTEND_DIR
  ? path.resolve(process.env.FRONTEND_DIR)
  : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'frontend');

/** Copy one of the website's photos into uploads/seed and return its /uploads URL ('' if missing). */
function photo(rel) {
  const src = path.join(FRONTEND, ...rel.split('/'));
  if (!fs.existsSync(src)) return '';
  const name = path.basename(src).replace(/[^a-zA-Z0-9._-]+/g, '-');
  const dir = path.join(UPLOAD_DIR, 'seed');
  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, name);
  if (!fs.existsSync(dest)) fs.copyFileSync(src, dest);
  return `/uploads/seed/${name}`;
}
const img = (rel, alt) => {
  const url = photo(rel);
  return url ? [{ url, alt }] : [];
};

const IMG = 'src/assets/images/';
const REAL = 'public/assets/Hummingbird Surf House/';
const ROOM = (n) => `public/assets/rooms/humming-bird-surf-house-bedroom-${n}.jpg`;

export async function migrateBookings() {
  const a = await Booking.updateMany({ status: 'REQUESTED' }, { $set: { status: 'PENDING' } });
  const pendingCheckout = await Booking.find({ status: 'DEPOSIT_PENDING' }).select('payment').lean();
  for (const b of pendingCheckout) {
    await Booking.updateOne({ _id: b._id }, { $set: { status: 'PENDING', checkoutAt: b.payment?.requestedAt || new Date() } });
  }
  await Booking.updateMany({ paymentStatus: { $exists: false } }, { $set: { paymentStatus: 'UNPAID', amountPaid: 0 } });
  await Booking.updateMany({ source: { $exists: false } }, { $set: { source: 'website' } });
  const moved = a.modifiedCount + pendingCheckout.length;
  if (moved) console.log(`Moved ${moved} booking(s) to the new statuses.`);

  if ((await Customer.estimatedDocumentCount()) === 0) {
    const bookings = await Booking.find({ leadEmail: { $nin: [null, ''] } }).sort({ createdAt: 1 });
    for (const b of bookings) await upsertCustomer(b);
    if (bookings.length) console.log(`Created customer records from ${bookings.length} booking(s).`);
  }
}

export async function seedCatalog() {
  if ((await RoomType.estimatedDocumentCount()) > 0 || (await Package.estimatedDocumentCount()) > 0) return;
  console.log('Catalog is empty: copying the current website rooms, packages and content into the database...');

  const rooms = [
    {
      slug: 'ocean-horizon-suite',
      name: 'Standard Double Room',
      category: 'Double Rooms',
      sizeSqm: 18,
      view: 'Garden View',
      maxGuests: 2,
      bedding: '1 Double Bed',
      pricePerNight: 35,
      shortDescription: 'A simple, comfortable air-conditioned room with a double bed, desk, and private bathroom — ideal for surfers and couples.',
      fullDescription:
        'Our Standard Double Room is a clean, relaxed base for days in the water. It includes air conditioning, a work desk, and a private bathroom with a shower, free toiletries, and a hairdryer. Weligama Beach is a 15-minute walk away.',
      amenities: ['Air Conditioning', 'Private Bathroom with Shower', 'Free Toiletries & Hairdryer', 'Free WiFi'],
      images: [...img(ROOM('01'), 'Standard Double Room at Hummingbird Surf House with a double bed'), ...img(ROOM('20'), 'Standard Double Room'), ...img(ROOM('19'), 'Standard Double Room')],
    },
    {
      slug: 'palm-courtyard-villa',
      name: 'Deluxe Double Room',
      category: 'Double Rooms',
      sizeSqm: 22,
      view: 'Garden View',
      maxGuests: 2,
      bedding: '1 Large Double Bed',
      pricePerNight: 45,
      shortDescription: 'A slightly larger double room looking onto the garden, with a desk, air conditioning, and private bathroom.',
      fullDescription:
        'The Deluxe Double Room offers a little more space and a view of the garden. Every stay includes free WiFi, air conditioning, a desk, and a private bathroom with a shower, free toiletries, and a hairdryer. Breakfast and room service are available.',
      amenities: ['Air Conditioning', 'Private Bathroom with Shower', 'Free Toiletries & Hairdryer', 'Free WiFi', 'Garden View'],
      images: [...img(ROOM('05'), 'Deluxe Double Room at Hummingbird Surf House overlooking the garden'), ...img(ROOM('06'), 'Deluxe Double Room'), ...img(ROOM('13'), 'Deluxe Double Room')],
    },
    {
      slug: 'bentota-beachfront-pavilion',
      name: 'Family Room',
      category: 'Family Rooms',
      sizeSqm: 30,
      view: 'Garden View',
      maxGuests: 4,
      bedding: '1 Double Bed + 2 Single Beds',
      pricePerNight: 70,
      shortDescription: 'A spacious family room sleeping up to four, with air conditioning, a desk, and a private bathroom.',
      fullDescription:
        'The Family Room gives families and small groups space to spread out, with a double bed and two single beds. It includes air conditioning, a desk, free WiFi, and a private bathroom with a shower, free toiletries, and a hairdryer. Airport transfers can be arranged on request.',
      amenities: ['Air Conditioning', 'Private Bathroom with Shower', 'Free Toiletries & Hairdryer', 'Free WiFi', 'Sleeps up to 4'],
      images: [...img(ROOM('03'), 'Spacious Family Room at Hummingbird Surf House with seating by the windows'), ...img(ROOM('10'), 'Family Room'), ...img(ROOM('02'), 'Family Room')],
    },
  ].map((r, i) => ({ ...r, sortOrder: i + 1 }));
  await RoomType.insertMany(rooms);

  const packages = [
    {
      slug: 'first-swell-sanctuary',
      title: 'Learn to Surf',
      category: 'Beginner',
      nights: 3,
      pricePerGuest: 180,
      recommendedRoom: 'Standard Double Room',
      summary: 'A simple introduction to surfing on Weligama’s gentle beach break, with daily lessons and comfortable rooms to rest in.',
      inclusions: ['3 Nights in a Standard Double Room', '3 Surf Lessons (80 Minutes Each)', 'Surfboard & Rashguard Included', 'Daily Breakfast'],
      images: img(`${IMG}surf_boards_pavilion_1794509505172.jpg`, 'Surfboards ready for a lesson at Hummingbird Surf House'),
    },
    {
      slug: 'twin-fin-weekend',
      title: 'Surf Weekend',
      category: 'Intermediate',
      nights: 4,
      pricePerGuest: 260,
      recommendedRoom: 'Deluxe Double Room',
      summary: 'A short break with morning and evening surf sessions, relaxed garden afternoons, and local food.',
      inclusions: ['4 Nights in a Deluxe Double Room', '4 Guided Surf Sessions', 'Board Rental Included', 'Daily Breakfast & One Rice and Curry Dinner'],
      images: img(`${REAL}06_937976735.jpg`, 'Deluxe Double Room at Hummingbird Surf House'),
    },
    {
      slug: 'southern-point-retreat',
      title: 'Surf Progression Week',
      category: 'Intermediate',
      nights: 5,
      pricePerGuest: 320,
      recommendedRoom: 'Standard Double Room',
      summary: 'For surfers ready to move beyond the beach break, with guided sessions at nearby reef and point breaks.',
      inclusions: ['5 Nights in a Standard Double Room', '4 Guided Surf Sessions at Nearby Breaks', 'Board Rental for the Whole Stay', 'Daily Breakfast'],
      images: img(`${IMG}surf_coastal_waves_1794509504860.jpg`, 'Waves at a surf break near Weligama'),
    },
    {
      slug: 'bentota-coastal-immersion',
      title: 'Family Surf Holiday',
      category: 'Private Guiding',
      nights: 7,
      pricePerGuest: 520,
      recommendedRoom: 'Family Room',
      includesAirportTransfer: true,
      summary: 'A week-long family stay with private surf lessons for all levels and an airport transfer included.',
      inclusions: ['7 Nights in a Family Room', '5 Private Surf Lessons', 'Round-Trip Airport Transfer', 'Daily Breakfast'],
      images: img(`${IMG}gallery_beach_cove_1794507424500.jpg`, 'Beach near Hummingbird Surf House in Weligama'),
    },
    {
      slug: 'room-only',
      title: 'Room Only',
      short: 'Stay',
      category: '',
      nights: 0,
      pricePerGuest: 0,
      isRoomOnly: true,
      summary: 'Just the room: you pay your share of the room rate for each night.',
      inclusions: ['Accommodation only'],
    },
  ].map((p, i) => ({ short: 'Package', ...p, name: `${p.title} ${p.short || 'Package'}`, sortOrder: i + 1 }));
  await Package.insertMany(packages);

  const services = [
    ['Garden', 'Green Space to Relax', 'Facility', 'Open Daily', 'Unwind in the property’s garden between surf sessions — a quiet outdoor space to relax in Denipitiya, Weligama.', ['On-Site Garden', 'Outdoor Relaxation Space', 'Peaceful Weligama Setting'], `${REAL}01_937976499.jpg`, 'Guests dining in the garden at Hummingbird Surf House'],
    ['Restaurant & Breakfast', 'On-Site Dining', 'Dining', 'Breakfast Available', 'Hummingbird Surf House has its own restaurant, and breakfast is available for guests. Kitchen facilities include a kettle, a table, and a dining area.', ['On-Site Restaurant', 'Breakfast Available', 'Kettle & Dining Area'], `${IMG}garden_breakfast_tea.jpg`, 'Tea being poured at breakfast in the garden at Hummingbird Surf House'],
    ['Room Service', 'Comfort in Your Room', 'Dining', 'On Request', 'Room service is offered at the property. Every room has air conditioning, a desk, and a private bathroom with a shower, free toiletries, and a hairdryer.', ['Room Service', 'Air-Conditioned Rooms', 'Private Bathroom & Toiletries'], `${REAL}03_937976731.jpg`, 'Air-conditioned room with desk at Hummingbird Surf House'],
    ['Beach Access', 'Weligama Beach · 15 Min Walk', 'Facility', 'Sunrise – Sunset', 'Weligama Beach is a 15-minute walk from Hummingbird Surf House, with Weligama’s surf breaks close by.', ['15-Minute Walk to the Beach', 'Close to Weligama Surf', 'Southern Coast Location'], `${IMG}beach_access.png`, 'Two people at the water’s edge at sunset on the beach near Hummingbird Surf House, Weligama'],
    ['Free WiFi & Parking', 'Stay Connected', 'Facility', 'Throughout the Property', 'Free WiFi is available throughout the property, and free private parking is available on site.', ['Free WiFi Everywhere', 'Free On-Site Parking', 'Family Rooms Available'], `${REAL}07_937976737.jpg`, 'Working on a laptop in a room with free WiFi at Hummingbird Surf House'],
    ['Airport Transfer & Travel', 'Getting Here', 'Transport', 'On Request', 'Airport pick-up and drop-off can be arranged. Koggala Airport is 13 km away, and Kumbalgama railway station is a 600 m walk from the property.', ['Airport Transfer', 'Koggala Airport · 13 km', 'Kumbalgama Station · 600 m'], `${IMG}airport_transfer.png`, 'Driver welcoming a guest beside a car at the airport for a transfer', 25, 'per transfer'],
  ];
  await Service.insertMany(
    services.map(([title, subtitle, category, hours, description, highlights, image, alt, price = null, priceUnit = ''], i) => ({
      slug: ['pool', 'dining', 'spa', 'beach', 'nature', 'private'][i],
      title, subtitle, category, hours, description, highlights, price, priceUnit,
      images: img(image, alt),
      sortOrder: i + 1,
    })),
  );

  const venues = [
    ['verandah-kitchen', 'Hummingbird Restaurant', 'On-Site Restaurant', '07:00 – 22:00 Daily', 'Restaurant · Dining Area', 'Our restaurant serves Sri Lankan and Western breakfasts, rice and curry, fresh local fish, and simple post-surf meals.', 'Sri Lankan Rice & Curry', `${REAL}01_937976499.jpg`, 'Guests dining at Hummingbird Restaurant'],
    ['salt-saffron-shack', 'Garden Breakfast Corner', 'Breakfast in the Garden', '07:00 – 10:30 Daily', 'Garden · Outdoor Seating', 'Start the day outdoors in the garden with fresh fruit, juices, Ceylon tea, and a Sri Lankan or Western breakfast.', 'Sri Lankan Breakfast', `${IMG}garden_breakfast_tea.jpg`, 'Tea being poured at breakfast in the garden at Hummingbird Surf House'],
    ['cinnamon-courtyard', 'Room Service', 'Dining in Your Room', '08:00 – 21:00 Daily', 'In-Room Dining', 'Prefer to eat in? Order from our menu and we will bring your meal or drinks to your room.', 'Chicken or Vegetable Kottu', `${REAL}03_937976731.jpg`, 'Room at Hummingbird Surf House, where room service is available'],
  ];
  await Venue.insertMany(venues.map(([slug, name, category, hours, setting, description, signatureDish, image, alt], i) => ({ slug, name, category, hours, setting, description, signatureDish, images: img(image, alt), sortOrder: i + 1 })));

  const menu = {
    Breakfast: [
      ['Sri Lankan Breakfast', 'Local Favourite', 'String hoppers, dhal curry, coconut sambol, and a boiled egg.', 6],
      ['Western Breakfast', 'Classic', 'Eggs your way, toast, butter and jam, with grilled tomato.', 6],
      ['Tropical Fruit Plate', 'Fresh Daily', 'Papaya, pineapple, banana, and seasonal fruit with curd and kithul treacle.', 4],
      ['Banana Pancakes', 'Surfer Favourite', 'Fluffy pancakes with fresh banana, honey, and lime.', 5],
    ],
    'Lunch & Dinner': [
      ['Sri Lankan Rice & Curry', 'House Special', 'Rice with a selection of vegetable curries, dhal, papadam, and sambol. Fish or chicken available.', 7],
      ['Grilled Fish of the Day', 'Weligama Catch', 'Fresh local fish with garlic butter, salad, and chips or rice.', 10],
      ['Chicken or Vegetable Kottu', 'Street Food Classic', 'Chopped roti stir-fried with vegetables, egg, and spices.', 6],
      ['Devilled Prawns', 'Southern Coast', 'Prawns tossed with onion, peppers, and a sweet-spicy sauce, served with rice.', 11],
    ],
    Drinks: [
      ['Fresh Fruit Juice', 'Fresh Daily', 'Mango, papaya, pineapple, watermelon, or lime.', 2],
      ['King Coconut', 'Local', 'Fresh king coconut water, served straight from the shell.', 2],
      ['Smoothie Bowl', 'Post-Surf', 'Blended banana and seasonal fruit topped with granola and coconut.', 5],
      ['Ceylon Tea or Coffee', 'Hot Drinks', 'Black tea, milk tea, or freshly brewed coffee.', 1],
    ],
  };
  await MenuItem.insertMany(
    Object.entries(menu).flatMap(([category, items]) => items.map(([name, origin, description, price], i) => ({ category, name, origin, description, price, sortOrder: i + 1 }))),
  );

  const gallery = [
    ['Hummingbird Surf House', 'The entrance to our surf house in Denipitiya, Weligama.', 'Property', `${REAL}02_937976730.jpg`, 'Hummingbird Surf House property in Weligama'],
    ['Weligama Beach', 'A 15-minute walk from the property.', 'Beach & Surf', `${IMG}gallery_beach_cove_1794507424500.jpg`, 'Sandy beach near Hummingbird Surf House'],
    ['Standard Double Room', 'Air-conditioned rooms with a desk and private bathroom.', 'Rooms', `${REAL}03_937976731.jpg`, 'Double room at Hummingbird Surf House'],
    ['The Garden', 'Breakfast and drinks outdoors in the garden.', 'Food & Garden', `${REAL}01_937976499.jpg`, 'Garden at Hummingbird Surf House'],
    ['Private Bathroom', 'Every room has a private bathroom with a rain shower.', 'Rooms', `${REAL}04_937976733.jpg`, 'Private bathroom with rain shower at Hummingbird Surf House'],
    ['Deluxe Double Room', 'Clean, bright rooms with comfortable double beds.', 'Rooms', `${REAL}06_937976735.jpg`, 'Deluxe Double Room at Hummingbird Surf House'],
  ];
  const galleryDocs = gallery
    .map(([title, caption, category, file, alt], i) => ({ title, caption, category, url: photo(file), alt, sortOrder: i + 1 }))
    .filter((g) => g.url);
  if (galleryDocs.length) await GalleryImage.insertMany(galleryDocs);

  // Contact details as the website shows them today; other text stays empty,
  // so the website keeps its own wording until it is edited here.
  if (!(await SiteDoc.exists({ _id: 'content' }))) {
    await SiteDoc.create({
      _id: 'content',
      data: { contact: { phone: '+94 41 000 0000', email: 'info@hummingbirdsurfhouse.com', whatsapp: '', address: 'Denipitiya, Weligama, Sri Lanka', mapUrl: '' } },
    });
  }
  invalidateCatalog();
  console.log(`Catalog ready: ${rooms.length} room types, ${packages.length} packages, ${services.length} services, ${galleryDocs.length} gallery photos.`);
}
