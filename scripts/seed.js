require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const GUIDES = [
  {
    email: 'james.mwangi@example.com',
    firstName: 'James',
    lastName: 'Mwangi',
    phoneNumber: '+254712345001',
    bio: 'Born and raised in Nairobi. I know every matatu route, every nyama choma joint, and every hidden rooftop in this city. 8 years showing visitors the real Nairobi.',
    region: 'Nairobi',
    languages: ['English', 'Swahili', 'Kikuyu'],
    specializations: ['Nightlife', 'Street Food', 'City Tours'],
    yearsOfExperience: 8,
    rating: 4.9
  },
  {
    email: 'amina.hassan@example.com',
    firstName: 'Amina',
    lastName: 'Hassan',
    phoneNumber: '+254712345002',
    bio: 'Coastal culture expert from Mombasa Old Town. Swahili cooking, dhow sailing, and centuries of coastal history are my passion.',
    region: 'Mombasa',
    languages: ['English', 'Swahili', 'Arabic'],
    specializations: ['Cultural Immersion', 'Cooking', 'History'],
    yearsOfExperience: 6,
    rating: 4.8
  },
  {
    email: 'daniel.kipchoge@example.com',
    firstName: 'Daniel',
    lastName: 'Kipchoge',
    phoneNumber: '+254712345003',
    bio: 'Maasai Mara safari guide and wildlife photographer. I grew up on the edge of the Mara and can find the big five when other guides come back empty.',
    region: 'Maasai Mara',
    languages: ['English', 'Swahili', 'Maa'],
    specializations: ['Wildlife Safari', 'Photography', 'Camping'],
    yearsOfExperience: 11,
    rating: 5.0
  }
];

const EXPERIENCES = [
  {
    guideIndex: 0,
    title: 'Nairobi Nightlife Crawl - Like a Local',
    description:
      'Skip the tourist bars. We hit the spots where Nairobians actually party: rooftop lounges in Westlands, live band joints in town, and late-night nyama choma. Local rates, zero tourist markup, and I handle all the logistics and safety.',
    category: 'nightlife',
    location: 'Nairobi',
    duration: 360,
    maxGroupSize: 8,
    pricePerPerson: 45,
    inclusions: ['Club entries at local rates', 'First round of drinks', 'Safe transport between venues', 'Local guide all night'],
    exclusions: ['Additional drinks', 'Hotel pickup outside CBD'],
    meetingPoint: 'Sarova Stanley Hotel Lobby, Nairobi CBD'
  },
  {
    guideIndex: 0,
    title: 'Nairobi Street Food Safari',
    description:
      'Mutura, smokies, mahindi choma, fresh sugarcane juice — taste the street food Nairobians eat every day. We walk through downtown markets and eastleigh eateries with stories behind every bite.',
    category: 'food',
    location: 'Nairobi',
    duration: 240,
    maxGroupSize: 6,
    pricePerPerson: 25,
    inclusions: ['All food tastings', 'Bottled water', 'Market entrance'],
    exclusions: ['Extra purchases at markets'],
    meetingPoint: 'Kencom Bus Stop, Moi Avenue'
  },
  {
    guideIndex: 1,
    title: 'Swahili Cooking Class in Mombasa Old Town',
    description:
      'Cook pilau, biryani, and coconut fish curry in a traditional Swahili home. We shop for spices in the old market first, then cook and eat together with my family. Recipes included.',
    category: 'cultural',
    location: 'Mombasa',
    duration: 300,
    maxGroupSize: 6,
    pricePerPerson: 35,
    inclusions: ['Market tour', 'All ingredients', 'Full meal', 'Recipe booklet'],
    exclusions: ['Transport to Old Town'],
    meetingPoint: 'Fort Jesus Main Gate, Mombasa'
  },
  {
    guideIndex: 1,
    title: 'Sunset Dhow Sailing & Seafood Dinner',
    description:
      'Sail a traditional dhow along the Mombasa coast at golden hour, then feast on grilled seafood on a quiet beach. Centuries-old sailing tradition, unforgettable evening.',
    category: 'adventure',
    location: 'Mombasa',
    duration: 240,
    maxGroupSize: 10,
    pricePerPerson: 55,
    inclusions: ['Dhow cruise', 'Seafood dinner', 'Soft drinks', 'Life jackets'],
    exclusions: ['Alcoholic drinks', 'Hotel transfers'],
    meetingPoint: 'Tudor Creek Jetty, Mombasa'
  },
  {
    guideIndex: 2,
    title: 'Maasai Mara 3-Day Safari at Local Rates',
    description:
      'The full Mara experience without the luxury-lodge markup: game drives at dawn and dusk, a night at an authentic tented camp, and a visit to a real Maasai village (not a tourist show). Big five sightings on 90% of my trips.',
    category: 'safari',
    location: 'Maasai Mara',
    duration: 4320,
    maxGroupSize: 6,
    pricePerPerson: 320,
    inclusions: ['Park fees', '4x4 safari vehicle', 'Tented camp accommodation', 'All meals', 'Maasai village visit'],
    exclusions: ['Drinks', 'Tips', 'Balloon safari (optional add-on)'],
    meetingPoint: 'Wilson Airport or Nairobi CBD pickup'
  },
  {
    guideIndex: 2,
    title: 'Wildlife Photography Day Trip - Nairobi National Park',
    description:
      "Lions, rhinos, and giraffes with a city skyline backdrop — only in Nairobi. I'll position you for the best light and teach practical wildlife photography along the way.",
    category: 'safari',
    location: 'Nairobi',
    duration: 600,
    maxGroupSize: 4,
    pricePerPerson: 95,
    inclusions: ['Park fees', 'Safari vehicle', 'Photography coaching', 'Packed lunch'],
    exclusions: ['Camera equipment rental'],
    meetingPoint: 'Nairobi National Park Main Gate, Langata Road'
  }
];

async function main() {
  console.log('Starting database seeding...');

  const password = await bcrypt.hash('Password123!', 10);

  // Admin user
  const admin = await prisma.user.upsert({
    where: { email: 'admin@elitetours.co.ke' },
    update: {},
    create: {
      email: 'admin@elitetours.co.ke',
      password: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'Admin123!ChangeMe', 10),
      firstName: 'Admin',
      lastName: 'User',
      userType: 'ADMIN',
      status: 'ACTIVE',
      emailVerified: true
    }
  });
  console.log('✓ Admin user:', admin.email);

  // Sample tourist
  const tourist = await prisma.user.upsert({
    where: { email: 'tourist@example.com' },
    update: {},
    create: {
      email: 'tourist@example.com',
      password,
      firstName: 'John',
      lastName: 'Doe',
      userType: 'TOURIST',
      status: 'ACTIVE',
      emailVerified: true,
      phoneNumber: '+254712345678'
    }
  });
  console.log('✓ Sample tourist:', tourist.email);

  // Guides with profiles and experiences
  for (const guideData of GUIDES) {
    const guideUser = await prisma.user.upsert({
      where: { email: guideData.email },
      update: {},
      create: {
        email: guideData.email,
        password,
        firstName: guideData.firstName,
        lastName: guideData.lastName,
        phoneNumber: guideData.phoneNumber,
        userType: 'GUIDE',
        status: 'ACTIVE',
        emailVerified: true
      }
    });

    const guide = await prisma.guide.upsert({
      where: { userId: guideUser.id },
      update: {},
      create: {
        userId: guideUser.id,
        bio: guideData.bio,
        region: guideData.region,
        languages: guideData.languages,
        specializations: guideData.specializations,
        yearsOfExperience: guideData.yearsOfExperience,
        rating: guideData.rating,
        reviewCount: 0,
        isVerified: true
      }
    });

    guideData.guideId = guide.id;
    console.log(`✓ Guide: ${guideUser.firstName} ${guideUser.lastName} (${guideData.region})`);
  }

  // Experiences (skip if already seeded)
  const existingCount = await prisma.experience.count();
  if (existingCount === 0) {
    for (const exp of EXPERIENCES) {
      const { guideIndex, ...data } = exp;
      await prisma.experience.create({
        data: {
          ...data,
          guideId: GUIDES[guideIndex].guideId,
          currency: 'USD',
          images: [],
          status: 'ACTIVE'
        }
      });
      console.log(`✓ Experience: ${data.title}`);
    }
  } else {
    console.log(`✓ Experiences already seeded (${existingCount} found)`);
  }

  console.log('\nSeeding completed successfully!');
  console.log('\nTest accounts (password: Password123!):');
  console.log('  Tourist: tourist@example.com');
  console.log('  Guide:   james.mwangi@example.com');
  console.log('  Admin:   admin@elitetours.co.ke (password: Admin123!ChangeMe)');
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
