const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Connect to Database
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected for seeding...');
  } catch (error) {
    console.error(`Database connection failed: ${error.message}`);
    process.exit(1);
  }
};

// Import Models
const User = require('./models/User');
const Stock = require('./models/Stock');
const Transaction = require('./models/Transaction');
const Portfolio = require('./models/Portfolio');

// Seed Data
const stocks = [
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    price: 175.50,
    description: 'Consumer electronics, software, and services company.',
    category: 'Technology',
    change: 1.25,
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    price: 415.20,
    description: 'Systems software, productivity suites, and cloud computing.',
    category: 'Technology',
    change: -0.45,
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    price: 170.80,
    description: 'Electric vehicles, solar energy, and battery storage.',
    category: 'Automotive',
    change: 4.82,
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com, Inc.',
    price: 185.10,
    description: 'E-commerce, cloud computing, online advertising, and digital streaming.',
    category: 'Retail',
    change: 0.15,
  },
  {
    symbol: 'GOOGL',
    name: 'Alphabet Inc.',
    price: 155.60,
    description: 'Search engines, online advertising, cloud services, and hardware.',
    category: 'Technology',
    change: 1.88,
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    price: 875.00,
    description: 'Graphics processing units (GPUs) and artificial intelligence hardware.',
    category: 'Technology',
    change: 5.12,
  },
  {
    symbol: 'META',
    name: 'Meta Platforms, Inc.',
    price: 480.25,
    description: 'Social networking services, VR hardware, and AI development.',
    category: 'Technology',
    change: -1.35,
  },
  {
    symbol: 'NFLX',
    name: 'Netflix, Inc.',
    price: 610.15,
    description: 'Subscription streaming service and media production house.',
    category: 'Entertainment',
    change: 0.88,
  },
];

const seedData = async () => {
  try {
    await connectDB();

    // Clear existing data
    console.log('Clearing database collection records...');
    await Transaction.deleteMany();
    await Portfolio.deleteMany();
    await User.deleteMany();
    await Stock.deleteMany();

    // Seed Stocks
    console.log('Seeding stock documents...');
    await Stock.insertMany(stocks);

    // Seed Default Users
    console.log('Seeding user documents...');
    // Mongoose hooks will hash these passwords on save (User.create invokes save hooks)
    await User.create([
      {
        username: 'john_doe',
        email: 'user@stockapp.com',
        password: 'user12345',
        role: 'USER',
        balance: 100000.00, // Starts with $100k
      },
      {
        username: 'admin_user',
        email: 'admin@stockapp.com',
        password: 'admin12345',
        role: 'ADMIN',
        balance: 150000.00,
      },
    ]);

    console.log('Database seeded successfully!');
    process.exit();
  } catch (error) {
    console.error(`Error with data seeding: ${error.message}`);
    process.exit(1);
  }
};

const destroyData = async () => {
  try {
    await connectDB();

    console.log('Destroying all collection documents...');
    await Transaction.deleteMany();
    await Portfolio.deleteMany();
    await User.deleteMany();
    await Stock.deleteMany();

    console.log('Database records destroyed successfully!');
    process.exit();
  } catch (error) {
    console.error(`Error with data destruction: ${error.message}`);
    process.exit(1);
  }
};

if (process.argv[2] === '-d') {
  destroyData();
} else {
  seedData();
}
