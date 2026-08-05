import bcrypt from 'bcryptjs';
import { User, Property, RoomType, Room, Notification, Booking, Review } from '../models/index.js';

const PROPERTIES = [
  {
    title: 'Colombo Urban Nest',
    description: 'Modern co-living in the heart of Colombo with shared kitchen, rooftop lounge, and weekly community events.',
    address: '42 Galle Road, Colpetty', city: 'Colombo', type: 'APARTMENT' as const,
    coordinates: [79.8612, 6.9271] as [number, number],
    amenities: ['WiFi', 'Laundry', 'Gym', 'Co-working', 'Kitchen'],
    images: ['https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800'],
    minimumStay: 3,
    roomTypes: [
      { name: 'Standard Shared', pricePerMonth: 45000, seatCapacity: 4, hasAC: false, rooms: ['A101', 'A102'] },
      { name: 'Premium AC', pricePerMonth: 65000, seatCapacity: 2, hasAC: true, rooms: ['B201'] },
    ],
  },
  {
    title: 'Kandy Green Haven',
    description: 'Eco-friendly co-living surrounded by hill-country greenery in Kandy.',
    address: '18 Peradeniya Road', city: 'Kandy', type: 'VILLA' as const,
    coordinates: [80.6337, 7.2906] as [number, number],
    amenities: ['WiFi', 'Garden', 'Kitchen', 'Parking'],
    images: ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'],
    minimumStay: 1,
    roomTypes: [{ name: 'Garden Room', pricePerMonth: 38000, seatCapacity: 3, hasAC: true, rooms: ['G1', 'G2'] }],
  },
  {
    title: 'Galle Fort Residence',
    description: 'Heritage co-living inside Galle Fort with sea breezes.',
    address: '7 Church Street', city: 'Galle', type: 'HOUSE' as const,
    coordinates: [80.2170, 6.0535] as [number, number],
    amenities: ['WiFi', 'Sea View', 'Kitchen', 'Security'],
    images: ['https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=800'],
    minimumStay: 3,
    roomTypes: [{ name: 'Fort View Room', pricePerMonth: 55000, seatCapacity: 2, hasAC: true, rooms: ['F101'] }],
  },
  {
    title: 'Negombo Beach Collective',
    description: 'Beach-side co-living near the airport with shared workspaces.',
    address: '55 Lewis Place', city: 'Negombo', type: 'HOTEL' as const,
    coordinates: [79.8358, 7.2088] as [number, number],
    amenities: ['WiFi', 'Beach Access', 'Kitchen', 'Events'],
    images: ['https://images.unsplash.com/photo-1554995207-c18c203602cb?w=800'],
    minimumStay: 1,
    roomTypes: [
      { name: 'Beach Shared', pricePerMonth: 42000, seatCapacity: 4, hasAC: false, rooms: ['N1'] },
      { name: 'Ocean Studio', pricePerMonth: 72000, seatCapacity: 1, hasAC: true, rooms: ['O1'] },
    ],
  },
  {
    title: 'Jaffna Cultural Loft',
    description: 'Artist-friendly loft spaces in northern Sri Lanka.',
    address: '12 Stanley Road', city: 'Jaffna', type: 'APARTMENT' as const,
    coordinates: [80.0255, 9.6615] as [number, number],
    amenities: ['WiFi', 'Studio', 'Events', 'Kitchen'],
    images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'],
    minimumStay: 3,
    roomTypes: [{ name: 'Loft Shared', pricePerMonth: 35000, seatCapacity: 5, hasAC: false, rooms: ['J1'] }],
  },
  {
    title: 'Matara Surf House',
    description: 'Laid-back co-living steps from Mirissa surf breaks and southern beaches.',
    address: '88 Beach Road', city: 'Matara', type: 'HOUSE' as const,
    coordinates: [80.5540, 5.9483] as [number, number],
    amenities: ['WiFi', 'Surf Storage', 'Kitchen', 'Beach Access'],
    images: ['https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800'],
    minimumStay: 1,
    roomTypes: [
      { name: 'Surf Bunk', pricePerMonth: 32000, seatCapacity: 6, hasAC: false, rooms: ['S1', 'S2'] },
      { name: 'Ocean Private', pricePerMonth: 58000, seatCapacity: 1, hasAC: true, rooms: ['O2'] },
    ],
  },
  {
    title: 'Ella Mountain Retreat',
    description: 'Scenic hill-country co-living with misty views and hiking trails nearby.',
    address: '3 Station Road', city: 'Ella', type: 'VILLA' as const,
    coordinates: [81.0550, 6.8667] as [number, number],
    amenities: ['WiFi', 'Mountain View', 'Kitchen', 'Fireplace'],
    images: ['https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800'],
    minimumStay: 1,
    roomTypes: [{ name: 'Mountain Shared', pricePerMonth: 40000, seatCapacity: 4, hasAC: false, rooms: ['M1'] }],
  },
  {
    title: 'Nuwara Eliya Tea Lodge',
    description: 'Cool-climate co-living surrounded by tea estates and colonial charm.',
    address: '25 Grand Hotel Road', city: 'Nuwara Eliya', type: 'HOTEL' as const,
    coordinates: [80.7829, 6.9497] as [number, number],
    amenities: ['WiFi', 'Heating', 'Garden', 'Kitchen', 'Parking'],
    images: ['https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=800'],
    minimumStay: 3,
    roomTypes: [
      { name: 'Tea Garden Room', pricePerMonth: 48000, seatCapacity: 3, hasAC: false, rooms: ['T1', 'T2'] },
      { name: 'Colonial Suite', pricePerMonth: 78000, seatCapacity: 2, hasAC: true, rooms: ['C1'] },
    ],
  },
  {
    title: 'Anuradhapura Heritage Stay',
    description: 'Peaceful co-living near ancient stupas and sacred sites.',
    address: '9 Sacred City Lane', city: 'Anuradhapura', type: 'HOUSE' as const,
    coordinates: [80.4037, 8.3114] as [number, number],
    amenities: ['WiFi', 'Bicycle Rental', 'Kitchen', 'Garden'],
    images: ['https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800'],
    minimumStay: 3,
    roomTypes: [{ name: 'Heritage Shared', pricePerMonth: 30000, seatCapacity: 4, hasAC: false, rooms: ['H1'] }],
  },
  {
    title: 'Trincomalee Bay Hostel',
    description: 'East-coast co-living with whale-watching tours and calm bays.',
    address: '14 Dutch Bay Road', city: 'Trincomalee', type: 'HOTEL' as const,
    coordinates: [81.2348, 8.5874] as [number, number],
    amenities: ['WiFi', 'Beach Access', 'Tours', 'Kitchen'],
    images: ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800'],
    minimumStay: 1,
    roomTypes: [
      { name: 'Bay Bunk', pricePerMonth: 28000, seatCapacity: 8, hasAC: false, rooms: ['B1'] },
      { name: 'Harbour View', pricePerMonth: 52000, seatCapacity: 2, hasAC: true, rooms: ['V1'] },
    ],
  },
  {
    title: 'Bentota Riverside Villa',
    description: 'Luxury co-living on the Bentota river with water sports nearby.',
    address: '6 Aluthgama Road', city: 'Bentota', type: 'VILLA' as const,
    coordinates: [79.9959, 6.4210] as [number, number],
    amenities: ['WiFi', 'Pool', 'River View', 'Kitchen', 'Parking'],
    images: ['https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800'],
    minimumStay: 3,
    roomTypes: [{ name: 'River Suite', pricePerMonth: 85000, seatCapacity: 2, hasAC: true, rooms: ['R1', 'R2'] }],
  },
  {
    title: 'Dehiwala City Hub',
    description: 'Affordable urban co-living near Colombo with great train links.',
    address: '33 Galle Road', city: 'Dehiwala', type: 'APARTMENT' as const,
    coordinates: [79.8689, 6.8561] as [number, number],
    amenities: ['WiFi', 'Co-working', 'Laundry', 'Kitchen', 'Gym'],
    images: ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800'],
    minimumStay: 1,
    roomTypes: [
      { name: 'City Shared', pricePerMonth: 36000, seatCapacity: 4, hasAC: false, rooms: ['D1', 'D2', 'D3'] },
      { name: 'Express AC', pricePerMonth: 54000, seatCapacity: 2, hasAC: true, rooms: ['E1'] },
    ],
  },
];

const EXPECTED_PROPERTY_COUNT = PROPERTIES.length;

export async function seedDatabase(clear = false) {
  const existingCount = await Property.countDocuments();
  const needsReseed = clear || existingCount === 0 || existingCount < EXPECTED_PROPERTY_COUNT;

  if (!needsReseed) return;

  if (existingCount > 0) {
    await Promise.all([
      Booking.deleteMany({}), Review.deleteMany({}),
      User.deleteMany({}), Property.deleteMany({}), RoomType.deleteMany({}),
      Room.deleteMany({}), Notification.deleteMany({}),
    ]);
  }

  const password = await bcrypt.hash('password123', 10);
  const [admin, tenant] = await User.create([
    { name: 'Nimali Perera', email: 'admin@nestboard.com', password, role: 'ADMIN' },
    { name: 'Alex Rivera', email: 'guest@nestboard.com', password, role: 'USER' },
  ]);

  for (const p of PROPERTIES) {
    const property = await Property.create({
      ownerId: admin._id,
      title: p.title,
      description: p.description,
      address: p.address,
      city: p.city,
      type: p.type,
      amenities: p.amenities,
      location: { type: 'Point', coordinates: p.coordinates },
      images: p.images,
      minimumStay: p.minimumStay,
      active: true,
    });

    for (const rt of p.roomTypes) {
      const roomType = await RoomType.create({
        propertyId: property._id,
        name: rt.name,
        pricePerMonth: rt.pricePerMonth,
        seatCapacity: rt.seatCapacity,
        hasAC: rt.hasAC,
      });
      for (const label of rt.rooms) {
        await Room.create({ propertyId: property._id, roomTypeId: roomType._id, label });
      }
    }
  }

  await Notification.create({
    userId: tenant._id,
    title: 'Welcome to NestBoard!',
    message: 'Explore co-living spaces across Sri Lanka and book your next home.',
    read: false,
  });

  console.log(`Database seeded with ${PROPERTIES.length} Sri Lanka properties`);
}
