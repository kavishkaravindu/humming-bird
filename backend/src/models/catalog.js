// What the property sells and shows: rooms, packages, services, restaurant,
// gallery and site content. The public website and booking engine read these
// through /api/public; the admin dashboard edits them.
import mongoose from 'mongoose';

const { Schema } = mongoose;
const image = new Schema({ url: String, alt: { type: String, default: '' } }, { _id: false });
const file = new Schema({ url: String, name: String }, { _id: false });
const opts = { timestamps: true, versionKey: false };

/* Room types (e.g. "Family Room") and the physical rooms of each type. */
export const UNIT_STATUSES = ['available', 'occupied', 'maintenance'];
const unitSchema = new Schema({
  name: { type: String, required: true }, // "Room 4", "Family 1"
  status: { type: String, enum: UNIT_STATUSES, default: 'available' },
  notes: { type: String, default: '' },
});

export const RoomType = mongoose.model(
  'RoomType',
  new Schema(
    {
      slug: { type: String, required: true, unique: true },
      name: { type: String, required: true, unique: true },
      category: { type: String, default: 'Double Rooms' },
      sizeSqm: { type: Number, default: 0 },
      view: { type: String, default: '' },
      maxGuests: { type: Number, required: true, min: 1 },
      bedding: { type: String, default: '' },
      pricePerNight: { type: Number, required: true, min: 0 },
      shortDescription: { type: String, default: '' },
      fullDescription: { type: String, default: '' },
      amenities: [String],
      images: [image],
      units: [unitSchema],
      active: { type: Boolean, default: true },
      sortOrder: { type: Number, default: 0 },
    },
    opts,
  ),
);

/* Packages. `name` ("Learn to Surf Package") is what bookings store and price by. */
const packageSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    short: { type: String, default: 'Package' },
    name: { type: String, required: true, unique: true },
    category: { type: String, default: '' },
    nights: { type: Number, default: 0, min: 0 },
    pricePerGuest: { type: Number, default: 0, min: 0 },
    /** Special (discounted) price per guest; null when there is none. */
    specialPrice: { type: Number, default: null },
    summary: { type: String, default: '' },
    description: { type: String, default: '' },
    inclusions: [String],
    exclusions: [String],
    terms: { type: String, default: '' },
    includesAirportTransfer: { type: Boolean, default: false },
    recommendedRoom: { type: String, default: '' }, // a RoomType name
    /** Most guests on this package in one booking (0 = no limit). */
    capacity: { type: Number, default: 0 },
    availableFrom: { type: Date, default: null },
    availableTo: { type: Date, default: null },
    images: [image],
    files: [file],
    /** The "Room Only Stay" option: always exists, cannot be deleted. */
    isRoomOnly: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  opts,
);
packageSchema.pre('validate', function setName() {
  this.name = `${this.title} ${this.short}`.trim();
});
export const Package = mongoose.model('Package', packageSchema);

/* Facilities & services (garden, transfers, surf lessons, yoga...). */
export const Service = mongoose.model(
  'Service',
  new Schema(
    {
      slug: { type: String, required: true, unique: true },
      title: { type: String, required: true },
      subtitle: { type: String, default: '' },
      category: { type: String, default: 'Facility' },
      hours: { type: String, default: '' },
      description: { type: String, default: '' },
      highlights: [String],
      price: { type: Number, default: null },
      priceUnit: { type: String, default: '' }, // "per person", "per day"
      available: { type: Boolean, default: true },
      availabilityNote: { type: String, default: '' },
      images: [image],
      active: { type: Boolean, default: true },
      sortOrder: { type: Number, default: 0 },
    },
    opts,
  ),
);

/* Restaurant: venues (restaurant, garden breakfast, room service) and menu items. */
export const Venue = mongoose.model(
  'Venue',
  new Schema(
    {
      slug: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      category: { type: String, default: '' },
      hours: { type: String, default: '' },
      setting: { type: String, default: '' },
      description: { type: String, default: '' },
      signatureDish: { type: String, default: '' },
      images: [image],
      active: { type: Boolean, default: true },
      sortOrder: { type: Number, default: 0 },
    },
    opts,
  ),
);

export const MenuItem = mongoose.model(
  'MenuItem',
  new Schema(
    {
      category: { type: String, required: true },
      name: { type: String, required: true },
      origin: { type: String, default: '' },
      description: { type: String, default: '' },
      price: { type: Number, required: true, min: 0 },
      active: { type: Boolean, default: true },
      sortOrder: { type: Number, default: 0 },
    },
    opts,
  ),
);

export const GalleryImage = mongoose.model(
  'GalleryImage',
  new Schema(
    {
      title: { type: String, default: '' },
      caption: { type: String, default: '' },
      category: { type: String, required: true },
      url: { type: String, required: true },
      alt: { type: String, default: '' },
      active: { type: Boolean, default: true },
      sortOrder: { type: Number, default: 0 },
    },
    opts,
  ),
);

/** Single documents: _id "content" (website text) and "settings" (system settings). */
export const SiteDoc = mongoose.model(
  'SiteDoc',
  new Schema({ _id: String, data: { type: Schema.Types.Mixed, default: {} } }, { timestamps: true, versionKey: false, minimize: false }),
);
