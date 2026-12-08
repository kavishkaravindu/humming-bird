import heroBeachfrontImg from '../assets/images/hero_beachfront_resort_1794507422373.jpg';
import welcomeOceanSuiteImg from '../assets/images/welcome_ocean_suite_1794507422220.jpg';
import diningPavilionImg from '../assets/images/dining_coastal_pavilion_1794507423260.jpg';
import spaSanctuaryImg from '../assets/images/spa_botanical_sanctuary_1794507423520.jpg';
import beachCoveImg from '../assets/images/gallery_beach_cove_1794507424500.jpg';
import surfCoastalWavesImg from '../assets/images/surf_coastal_waves_1794509504860.jpg';
import surfBoardsPavilionImg from '../assets/images/surf_boards_pavilion_1794509505172.jpg';
import foodTunaCrudoImg from '../assets/images/food_tuna_crudo_1794510267201.jpg';
import foodCrabHopperImg from '../assets/images/food_crab_hopper_1794510268945.jpg';
import gardenBreakfastTeaImg from '../assets/images/garden_breakfast_tea.jpg';
import airportTransferImg from '../assets/images/airport_transfer.png';
import beachAccessImg from '../assets/images/beach_access.png';

// Real property photos (public/assets/Hummingbird Surf House)
const REAL_PHOTO_DIR = `${import.meta.env.BASE_URL}assets/Hummingbird%20Surf%20House/`;
const realGardenDiningImg = REAL_PHOTO_DIR + '01_937976499.jpg';
const realEntranceImg = REAL_PHOTO_DIR + '02_937976730.jpg';
const realRoomDeskImg = REAL_PHOTO_DIR + '03_937976731.jpg';
const realBathroomImg = REAL_PHOTO_DIR + '04_937976733.jpg';
const realLampDetailImg = REAL_PHOTO_DIR + '05_937976734.jpg';
const realBedroomImg = REAL_PHOTO_DIR + '06_937976735.jpg';
const realRoomWorkspaceImg = REAL_PHOTO_DIR + '07_937976737.jpg';

// Room photos (public/assets/rooms), resized from "asset humming bird/rooms]"
const ROOM_PHOTO_DIR = `${import.meta.env.BASE_URL}assets/rooms/`;
const roomPhoto = (n: string) => `${ROOM_PHOTO_DIR}humming-bird-surf-house-bedroom-${n}.jpg`;

export const ROOM_PHOTOS: { src: string; alt: string }[] = [
  '01', '05', '03', '20', '06', '19', '13', '10', '02', '12', '15', '21',
  '04', '07', '18', '22', '09', '16', '14', '08', '17', '11', '25', '26',
].map((n) => ({ src: roomPhoto(n), alt: `Bedroom at Hummingbird Surf House, Weligama (photo ${n})` }));

export const RESORT_MEDIA = {
  hero: realGardenDiningImg,
  entrance: realEntranceImg,
  bedroom: realBedroomImg,
  roomDesk: realRoomDeskImg,
  welcomeSuite: realRoomWorkspaceImg,
  diningPavilion: realGardenDiningImg,
  spaSanctuary: realGardenDiningImg,
  beachCove: beachCoveImg,
  surfWaves: surfCoastalWavesImg,
  surfPavilion: surfBoardsPavilionImg,
  tunaCrudo: foodTunaCrudoImg,
  crabHopper: gardenBreakfastTeaImg,
};

/** Room categories are managed in the admin, so any label is allowed ('All' is the filter-everything tab). */
export type RoomCategory = string;

export interface Room {
  id: string;
  name: string;
  category: RoomCategory;
  sizeSqm: number;
  view: string;
  maxGuests: number;
  bedding: string;
  pricePerNight: number;
  shortDescription: string;
  fullDescription: string;
  amenities: string[];
  image: string;
  imageAlt: string;
  /** Every photo of the room (from the API), the first being `image`. */
  images?: { url: string; alt: string }[];
}

export const ROOMS: Room[] = [
  {
    id: 'ocean-horizon-suite',
    name: 'Standard Double Room',
    category: 'Double Rooms',
    sizeSqm: 18,
    view: 'Garden View',
    maxGuests: 2,
    bedding: '1 Double Bed',
    pricePerNight: 35,
    shortDescription:
      'A simple, comfortable air-conditioned room with a double bed, desk, and private bathroom — ideal for surfers and couples.',
    fullDescription:
      'Our Standard Double Room is a clean, relaxed base for days in the water. It includes air conditioning, a work desk, and a private bathroom with a shower, free toiletries, and a hairdryer. Weligama Beach is a 15-minute walk away.',
    amenities: ['Air Conditioning', 'Private Bathroom with Shower', 'Free Toiletries & Hairdryer', 'Free WiFi'],
    image: roomPhoto('01'),
    imageAlt: 'Standard Double Room at Hummingbird Surf House with a double bed',
  },
  {
    id: 'palm-courtyard-villa',
    name: 'Deluxe Double Room',
    category: 'Double Rooms',
    sizeSqm: 22,
    view: 'Garden View',
    maxGuests: 2,
    bedding: '1 Large Double Bed',
    pricePerNight: 45,
    shortDescription:
      'A slightly larger double room looking onto the garden, with a desk, air conditioning, and private bathroom.',
    fullDescription:
      'The Deluxe Double Room offers a little more space and a view of the garden. Every stay includes free WiFi, air conditioning, a desk, and a private bathroom with a shower, free toiletries, and a hairdryer. Breakfast and room service are available.',
    amenities: ['Air Conditioning', 'Private Bathroom with Shower', 'Free Toiletries & Hairdryer', 'Free WiFi', 'Garden View'],
    image: roomPhoto('05'),
    imageAlt: 'Deluxe Double Room at Hummingbird Surf House overlooking the garden',
  },
  {
    id: 'bentota-beachfront-pavilion',
    name: 'Family Room',
    category: 'Family Rooms',
    sizeSqm: 30,
    view: 'Garden View',
    maxGuests: 4,
    bedding: '1 Double Bed + 2 Single Beds',
    pricePerNight: 70,
    shortDescription:
      'A spacious family room sleeping up to four, with air conditioning, a desk, and a private bathroom.',
    fullDescription:
      'The Family Room gives families and small groups space to spread out, with a double bed and two single beds. It includes air conditioning, a desk, free WiFi, and a private bathroom with a shower, free toiletries, and a hairdryer. Airport transfers can be arranged on request.',
    amenities: ['Air Conditioning', 'Private Bathroom with Shower', 'Free Toiletries & Hairdryer', 'Free WiFi', 'Sleeps up to 4'],
    image: roomPhoto('03'),
    imageAlt: 'Spacious Family Room at Hummingbird Surf House with seating by the windows',
  },
];

export interface FacilityExperience {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  hours: string;
  description: string;
  highlights: string[];
  image: string;
  imageAlt: string;
  /** False when the service is temporarily unavailable (from the API). */
  available?: boolean;
  availabilityNote?: string;
  /** Price and its unit (e.g. "per person"), when the service is charged. */
  price?: number | null;
  priceUnit?: string;
}

export const FACILITIES: FacilityExperience[] = [
  {
    id: 'pool',
    number: '01',
    title: 'Garden',
    subtitle: 'Green Space to Relax',
    hours: 'Open Daily',
    description:
      'Unwind in the property’s garden between surf sessions — a quiet outdoor space to relax in Denipitiya, Weligama.',
    highlights: ['On-Site Garden', 'Outdoor Relaxation Space', 'Peaceful Weligama Setting'],
    image: realGardenDiningImg,
    imageAlt: 'Guests dining in the garden at Hummingbird Surf House',
  },
  {
    id: 'dining',
    number: '02',
    title: 'Restaurant & Breakfast',
    subtitle: 'On-Site Dining',
    hours: 'Breakfast Available',
    description:
      'Hummingbird Surf House has its own restaurant, and breakfast is available for guests. Kitchen facilities include a kettle, a table, and a dining area.',
    highlights: ['On-Site Restaurant', 'Breakfast Available', 'Kettle & Dining Area'],
    image: gardenBreakfastTeaImg,
    imageAlt: 'Tea being poured at breakfast in the garden at Hummingbird Surf House',
  },
  {
    id: 'spa',
    number: '03',
    title: 'Room Service',
    subtitle: 'Comfort in Your Room',
    hours: 'On Request',
    description:
      'Room service is offered at the property. Every room has air conditioning, a desk, and a private bathroom with a shower, free toiletries, and a hairdryer.',
    highlights: ['Room Service', 'Air-Conditioned Rooms', 'Private Bathroom & Toiletries'],
    image: realRoomDeskImg,
    imageAlt: 'Air-conditioned room with desk at Hummingbird Surf House',
  },
  {
    id: 'beach',
    number: '04',
    title: 'Beach Access',
    subtitle: 'Weligama Beach · 15 Min Walk',
    hours: 'Sunrise – Sunset',
    description:
      'Weligama Beach is a 15-minute walk from Hummingbird Surf House, with Weligama’s surf breaks close by.',
    highlights: ['15-Minute Walk to the Beach', 'Close to Weligama Surf', 'Southern Coast Location'],
    image: beachAccessImg,
    imageAlt: 'Two people at the water’s edge at sunset on the beach near Hummingbird Surf House, Weligama',
  },
  {
    id: 'nature',
    number: '05',
    title: 'Free WiFi & Parking',
    subtitle: 'Stay Connected',
    hours: 'Throughout the Property',
    description:
      'Free WiFi is available throughout the property, and free private parking is available on site.',
    highlights: ['Free WiFi Everywhere', 'Free On-Site Parking', 'Family Rooms Available'],
    image: realRoomWorkspaceImg,
    imageAlt: 'Working on a laptop in a room with free WiFi at Hummingbird Surf House',
  },
  {
    id: 'private',
    number: '06',
    title: 'Airport Transfer & Travel',
    subtitle: 'Getting Here',
    hours: 'On Request',
    description:
      'Airport pick-up and drop-off can be arranged. Koggala Airport is 13 km away, and Kumbalgama railway station is a 600 m walk from the property.',
    highlights: ['Airport Transfer', 'Koggala Airport · 13 km', 'Kumbalgama Station · 600 m'],
    image: airportTransferImg,
    imageAlt: 'Driver welcoming a guest beside a car at the airport for a transfer',
  },
];

/** Menu categories are managed in the admin. */
export type DiningCategory = string;

export interface MenuItem {
  name: string;
  origin: string;
  description: string;
  price: number;
}

export const DINING_MENUS: Record<DiningCategory, MenuItem[]> = {
  Breakfast: [
    {
      name: 'Sri Lankan Breakfast',
      origin: 'Local Favourite',
      description: 'String hoppers, dhal curry, coconut sambol, and a boiled egg.',
      price: 6,
    },
    {
      name: 'Western Breakfast',
      origin: 'Classic',
      description: 'Eggs your way, toast, butter and jam, with grilled tomato.',
      price: 6,
    },
    {
      name: 'Tropical Fruit Plate',
      origin: 'Fresh Daily',
      description: 'Papaya, pineapple, banana, and seasonal fruit with curd and kithul treacle.',
      price: 4,
    },
    {
      name: 'Banana Pancakes',
      origin: 'Surfer Favourite',
      description: 'Fluffy pancakes with fresh banana, honey, and lime.',
      price: 5,
    },
  ],
  'Lunch & Dinner': [
    {
      name: 'Sri Lankan Rice & Curry',
      origin: 'House Special',
      description: 'Rice with a selection of vegetable curries, dhal, papadam, and sambol. Fish or chicken available.',
      price: 7,
    },
    {
      name: 'Grilled Fish of the Day',
      origin: 'Weligama Catch',
      description: 'Fresh local fish with garlic butter, salad, and chips or rice.',
      price: 10,
    },
    {
      name: 'Chicken or Vegetable Kottu',
      origin: 'Street Food Classic',
      description: 'Chopped roti stir-fried with vegetables, egg, and spices.',
      price: 6,
    },
    {
      name: 'Devilled Prawns',
      origin: 'Southern Coast',
      description: 'Prawns tossed with onion, peppers, and a sweet-spicy sauce, served with rice.',
      price: 11,
    },
  ],
  Drinks: [
    {
      name: 'Fresh Fruit Juice',
      origin: 'Fresh Daily',
      description: 'Mango, papaya, pineapple, watermelon, or lime.',
      price: 2,
    },
    {
      name: 'King Coconut',
      origin: 'Local',
      description: 'Fresh king coconut water, served straight from the shell.',
      price: 2,
    },
    {
      name: 'Smoothie Bowl',
      origin: 'Post-Surf',
      description: 'Blended banana and seasonal fruit topped with granola and coconut.',
      price: 5,
    },
    {
      name: 'Ceylon Tea or Coffee',
      origin: 'Hot Drinks',
      description: 'Black tea, milk tea, or freshly brewed coffee.',
      price: 1,
    },
  ],
};

/** Gallery categories are managed in the admin ('All' is the filter-everything tab). */
export type GalleryCategory = string;

/** The built-in gallery tabs, in display order. */
export const GALLERY_CATEGORIES: GalleryCategory[] = ['Property', 'Rooms', 'Food & Garden', 'Beach & Surf'];

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  image: string;
  imageAlt: string;
  aspectClass: string;
}

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-1',
    title: 'Hummingbird Surf House',
    caption: 'The entrance to our surf house in Denipitiya, Weligama.',
    category: 'Property',
    image: realEntranceImg,
    imageAlt: 'Hummingbird Surf House property in Weligama',
    aspectClass: 'md:col-span-2 md:row-span-2 aspect-[16/10] md:aspect-auto md:h-full',
  },
  {
    id: 'gal-2',
    title: 'Weligama Beach',
    caption: 'A 15-minute walk from the property.',
    category: 'Beach & Surf',
    image: beachCoveImg,
    imageAlt: 'Sandy beach near Hummingbird Surf House',
    aspectClass: 'aspect-[3/4] md:h-full',
  },
  {
    id: 'gal-3',
    title: 'Standard Double Room',
    caption: 'Air-conditioned rooms with a desk and private bathroom.',
    category: 'Rooms',
    image: realRoomDeskImg,
    imageAlt: 'Double room at Hummingbird Surf House',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'gal-4',
    title: 'The Garden',
    caption: 'Breakfast and drinks outdoors in the garden.',
    category: 'Food & Garden',
    image: realGardenDiningImg,
    imageAlt: 'Garden at Hummingbird Surf House',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'gal-5',
    title: 'Private Bathroom',
    caption: 'Every room has a private bathroom with a rain shower.',
    category: 'Rooms',
    image: realBathroomImg,
    imageAlt: 'Private bathroom with rain shower at Hummingbird Surf House',
    aspectClass: 'aspect-[4/3]',
  },
  {
    id: 'gal-6',
    title: 'Deluxe Double Room',
    caption: 'Clean, bright rooms with comfortable double beds.',
    category: 'Rooms',
    image: realBedroomImg,
    imageAlt: 'Deluxe Double Room at Hummingbird Surf House',
    aspectClass: 'md:col-span-2 aspect-[16/9]',
  },
];

export interface Testimonial {
  id: string;
  quote: string;
  guestName: string;
  origin: string;
  suiteStayed: string;
  stayDate: string;
}

export const TESTIMONIALS: Testimonial[] = [
  {
    id: 'rev-1',
    quote:
      'There is an effortless stillness here that is exceedingly rare. Waking to sheer linen curtains catching the Indian Ocean breeze felt less like a hotel and more like our own private architectural residence.',
    guestName: 'Elena Vance',
    origin: 'Zurich, Switzerland',
    suiteStayed: 'Cliffside Infinity Pool Villa',
    stayDate: 'October 2026',
  },
  {
    id: 'rev-2',
    quote:
      'Every detail whispers restraint—warm travertine underfoot, unhurried Ayurvedic rituals in the courtyard, and the finest seared yellowfin tuna we have tasted anywhere in Asia.',
    guestName: 'Julian & Claire Mercer',
    origin: 'London, United Kingdom',
    suiteStayed: 'Ocean Horizon Suite',
    stayDate: 'September 2026',
  },
  {
    id: 'rev-3',
    quote:
      'The staff anticipated every quiet wish without ever intruding. From sunrise mangrove kayaking to our candlelit dinner on the cove, Hummingbird Surf House restored a sense of unhurried time.',
    guestName: 'Kenji Takahashi',
    origin: 'Tokyo, Japan',
    suiteStayed: 'The Weligama Beachfront Pavilion',
    stayDate: 'August 2026',
  },
];

export interface BookingAddon {
  id: string;
  name: string;
  description: string;
  price: number;
}

export const BOOKING_ADDONS: BookingAddon[] = [
  {
    id: 'chauffeur',
    name: 'Airport Transfer',
    description: 'Airport pick-up and/or drop-off. Koggala Airport is 13 km from the property.',
    price: 25,
  },
  {
    id: 'ayurveda',
    name: 'Surf Lesson (2 Hours)',
    description: 'Beginner-friendly lesson with an instructor, board and rashguard included.',
    price: 30,
  },
  {
    id: 'catamaran',
    name: 'Surfboard Rental (Per Day)',
    description: 'Soft-top or hard board rental for your own sessions.',
    price: 10,
  },
];

/** Package levels/categories are managed in the admin ('All Levels' is the filter-everything tab). */
export type SurfLevelCategory = string;

export interface SurfPackage {
  id: string;
  title: string;
  level: SurfLevelCategory;
  nights: number;
  recommendedRoomId: string;
  recommendedSuiteName: string;
  pricePerGuest: number;
  summary: string;
  inclusions: string[];
  image: string;
  imageAlt: string;
  /** Regular price, shown struck through when `pricePerGuest` is a lower special price. */
  regularPrice?: number;
  exclusions?: string[];
  terms?: string;
  /** Downloadable brochure or other file. */
  brochure?: { url: string; name: string };
}

export const SURF_PACKAGES: SurfPackage[] = [
  {
    id: 'first-swell-sanctuary',
    title: 'Learn to Surf',
    level: 'Beginner',
    nights: 3,
    recommendedRoomId: 'ocean-horizon-suite',
    recommendedSuiteName: 'Standard Double Room',
    pricePerGuest: 180,
    summary:
      'A simple introduction to surfing on Weligama’s gentle beach break, with daily lessons and comfortable rooms to rest in.',
    inclusions: [
      '3 Nights in a Standard Double Room',
      '3 Surf Lessons (80 Minutes Each)',
      'Surfboard & Rashguard Included',
      'Daily Breakfast',
    ],
    image: surfBoardsPavilionImg,
    imageAlt: 'Surfboards ready for a lesson at Hummingbird Surf House',
  },
  {
    id: 'southern-point-retreat',
    title: 'Surf Progression Week',
    level: 'Intermediate',
    nights: 5,
    recommendedRoomId: 'ocean-horizon-suite',
    recommendedSuiteName: 'Standard Double Room',
    pricePerGuest: 320,
    summary:
      'For surfers ready to move beyond the beach break, with guided sessions at nearby reef and point breaks.',
    inclusions: [
      '5 Nights in a Standard Double Room',
      '4 Guided Surf Sessions at Nearby Breaks',
      'Board Rental for the Whole Stay',
      'Daily Breakfast',
    ],
    image: surfCoastalWavesImg,
    imageAlt: 'Waves at a surf break near Weligama',
  },
  {
    id: 'bentota-coastal-immersion',
    title: 'Family Surf Holiday',
    level: 'Private Guiding',
    nights: 7,
    recommendedRoomId: 'bentota-beachfront-pavilion',
    recommendedSuiteName: 'Family Room',
    pricePerGuest: 520,
    summary:
      'A week-long family stay with private surf lessons for all levels and an airport transfer included.',
    inclusions: [
      '7 Nights in a Family Room',
      '5 Private Surf Lessons',
      'Round-Trip Airport Transfer',
      'Daily Breakfast',
    ],
    image: beachCoveImg,
    imageAlt: 'Beach near Hummingbird Surf House in Weligama',
  },
  {
    id: 'twin-fin-weekend',
    title: 'Surf Weekend',
    level: 'Intermediate',
    nights: 4,
    recommendedRoomId: 'palm-courtyard-villa',
    recommendedSuiteName: 'Deluxe Double Room',
    pricePerGuest: 260,
    summary:
      'A short break with morning and evening surf sessions, relaxed garden afternoons, and local food.',
    inclusions: [
      '4 Nights in a Deluxe Double Room',
      '4 Guided Surf Sessions',
      'Board Rental Included',
      'Daily Breakfast & One Rice and Curry Dinner',
    ],
    image: realBedroomImg,
    imageAlt: 'Deluxe Double Room at Hummingbird Surf House',
  },
];

export interface SurfBreak {
  name: string;
  distance: string;
  waveType: string;
  season: string;
  description: string;
}

export const SURF_BREAKS: SurfBreak[] = [
  {
    name: 'Weligama Bay',
    distance: 'Local Beach Break',
    waveType: 'Gentle Sandy Beach Break · 2–4 ft',
    season: 'November – April',
    description:
      'Weligama’s wide sandy bay offers forgiving waist-high rollers ideal for longboarding and relaxed dawn coaching.',
  },
  {
    name: 'Mirissa Reef',
    distance: 'Short Drive East',
    waveType: 'Consistent Reef Break · 3–6 ft',
    season: 'November – April',
    description:
      'Crisp morning walls over a reef bottom delivering clean rides for intermediate and seasoned twin-fin riders.',
  },
  {
    name: 'Midigama & Kabalana Points',
    distance: 'Short Drive West',
    waveType: 'Peeling Point & Reef Breaks · 3–7 ft',
    season: 'Year-Round Window',
    description:
      'Classic southern Sri Lankan point breaks accessed early with our resident surf guide before mid-morning winds arrive.',
  },
];

export interface RestaurantVenue {
  id: string;
  name: string;
  category: string;
  hours: string;
  setting: string;
  description: string;
  signatureDish: string;
  image: string;
  imageAlt: string;
}

export const RESTAURANTS: RestaurantVenue[] = [
  {
    id: 'verandah-kitchen',
    name: 'Hummingbird Restaurant',
    category: 'On-Site Restaurant',
    hours: '07:00 – 22:00 Daily',
    setting: 'Restaurant · Dining Area',
    description:
      'Our restaurant serves Sri Lankan and Western breakfasts, rice and curry, fresh local fish, and simple post-surf meals.',
    signatureDish: 'Sri Lankan Rice & Curry',
    image: realGardenDiningImg,
    imageAlt: 'Guests dining at Hummingbird Restaurant',
  },
  {
    id: 'salt-saffron-shack',
    name: 'Garden Breakfast Corner',
    category: 'Breakfast in the Garden',
    hours: '07:00 – 10:30 Daily',
    setting: 'Garden · Outdoor Seating',
    description:
      'Start the day outdoors in the garden with fresh fruit, juices, Ceylon tea, and a Sri Lankan or Western breakfast.',
    signatureDish: 'Sri Lankan Breakfast',
    image: gardenBreakfastTeaImg,
    imageAlt: 'Tea being poured at breakfast in the garden at Hummingbird Surf House',
  },
  {
    id: 'cinnamon-courtyard',
    name: 'Room Service',
    category: 'Dining in Your Room',
    hours: '08:00 – 21:00 Daily',
    setting: 'In-Room Dining',
    description:
      'Prefer to eat in? Order from our menu and we will bring your meal or drinks to your room.',
    signatureDish: 'Chicken or Vegetable Kottu',
    image: realRoomDeskImg,
    imageAlt: 'Room at Hummingbird Surf House, where room service is available',
  },
];

export interface FoodRecipe {
  id: string;
  title: string;
  course: string;
  prepTime: string;
  cookTime: string;
  servings: number;
  chefNote: string;
  description: string;
  ingredients: string[];
  steps: string[];
  image: string;
  imageAlt: string;
}

export const FOOD_RECIPES: FoodRecipe[] = [
  {
    id: 'yellowfin-tuna-crudo',
    title: 'Yellowfin Tuna Crudo with Green Mango & Coconut Cream',
    course: 'First Course · Raw & Coastal',
    prepTime: '20 min',
    cookTime: '0 min',
    servings: 2,
    chefNote:
      'Best served chilled on stoneware plates with a crisp dry Chablis or our cold-distilled lemongrass botanical.',
    description:
      'Our signature coastal starter pairing fresh southern Sri Lankan yellowfin tuna with tart green mango ribbons, cold-pressed coconut milk, and crisp fried curry leaves.',
    ingredients: [
      '220 g sashimi-grade yellowfin tuna loin, sliced 5 mm thick',
      '1/2 firm green mango, shaved into thin ribbons',
      '60 ml first-press fresh coconut cream, chilled',
      '12 fresh Sri Lankan curry leaves, crisped in coconut oil',
      '1 fresh lime (zest and 2 tbsp juice)',
      '1 tsp toasted black sesame seeds & flaky sea salt',
    ],
    steps: [
      'Arrange the chilled yellowfin tuna slices in a gentle crescent across two pale ceramic plates.',
      'Whisk the chilled coconut cream with half the lime juice and a pinch of sea salt until silky.',
      'Drape delicate green mango ribbons between the tuna slices and spoon droplets of coconut cream around the plate.',
      'Warm 1 tablespoon of coconut oil in a small pan until shimmering, fry the curry leaves for 10 seconds until crisp, and drain on linen paper.',
      'Scatter the crisp curry leaves, toasted sesame seeds, and freshly grated lime zest over the crudo and serve immediately.',
    ],
    image: foodTunaCrudoImg,
    imageAlt: 'Yellowfin tuna crudo with green mango ribbons, coconut cream, and curry leaves on stoneware plate',
  },
  {
    id: 'bentota-crab-hopper',
    title: 'Weligama Bay Crab & Crisp Lace Hopper',
    course: 'Morning Signature · Sri Lankan Coastal',
    prepTime: '25 min',
    cookTime: '20 min',
    servings: 2,
    chefNote:
      'Allow the rice-flour and coconut-milk batter to ferment gently overnight for that delicate lace-crisp rim.',
    description:
      'An elevated breakfast heirloom from Hummingbird Restaurant: golden fermented coconut-milk hoppers cradling sweet Weligama Bay mud crab sautéed with Ceylon turmeric and shallots.',
    ingredients: [
      '180 g fresh picked Weligama Bay crab meat',
      '200 g fermented Sri Lankan rice-flour & coconut-milk hopper batter',
      '2 shallots, finely sliced & 2 cloves garlic, crushed',
      '1/2 tsp roasted Ceylon curry powder & 1/4 tsp turmeric',
      '8 fresh curry leaves & 1 mild red chilli, thinly sliced',
      '1 charred lime half & fresh coriander microgreens to finish',
    ],
    steps: [
      'Gently warm 1 tablespoon virgin coconut oil in a heavy skillet. Sauté shallots, garlic, curry leaves, and spices for 3 minutes until fragrant.',
      'Fold in the fresh crab meat and a splash of coconut milk, tossing lightly for 2 minutes so the crab stays sweet and tender.',
      'Heat a traditional curved hopper pan over medium flame, swirl 1 ladle of batter up the sides to form a thin lacy skirt, cover, and cook 3 minutes until golden and crisp.',
      'Lift the crisp hopper onto a warm plate, spoon the spiced lagoon crab into the centre, and finish with microgreens, sliced chilli, and charred lime.',
    ],
    image: foodCrabHopperImg,
    imageAlt: 'Golden crisp Sri Lankan hopper bowl filled with spiced Weligama Bay crab and herbs',
  },
  {
    id: 'saffron-tamarind-lobster',
    title: 'Chargrilled Reef Lobster with Tamarind Brown Butter',
    course: 'Evening Hearth · Wood-Fired',
    prepTime: '15 min',
    cookTime: '15 min',
    servings: 2,
    chefNote:
      'Serve alongside steamed heirloom Sri Lankan red rice and charred morning-picked lime.',
    description:
      'Sweet Indian Ocean spiny lobster halved and grilled over coconut husks, glazed with warm tamarind brown butter and Kashmiri saffron.',
    ingredients: [
      '2 medium southern spiny lobsters (approx. 450 g each), split lengthwise',
      '75 g cultured unsalted butter',
      '1.5 tbsp fresh tamarind pulp concentrate',
      '1 generous pinch saffron threads steeped in 2 tbsp warm stock',
      '1 clove roasted garlic, mashed into paste',
      'Flaky sea salt & freshly cracked Tellicherry black pepper',
    ],
    steps: [
      'Pat the split lobster tails dry, brush lightly with olive oil, and season with sea salt and black pepper.',
      'In a small saucepan, melt the butter until foaming and nutty golden brown. Remove from heat and whisk in tamarind concentrate, roasted garlic, and saffron infusion.',
      'Place lobsters shell-side down over medium-hot charcoal embers for 6 minutes until the shells blush crimson.',
      'Flip flesh-side down for 90 seconds, then turn upright, spoon generously with warm tamarind brown butter, and serve straight from the hearth.',
    ],
    image: diningPavilionImg,
    imageAlt: 'Oceanfront dinner service at Hummingbird Surf House with candlelit coastal dining',
  },
];


