const { PrismaClient } = require('@prisma/client');
const redis = require('redis');

// Initialize Prisma Client
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error']
});

// Redis is optional: when REDIS_ENABLED !== 'true' (e.g. local development
// without a Redis install) we use an in-memory stub so features that depend
// on it (token blacklist, caching) degrade gracefully instead of crashing.
const REDIS_ENABLED = process.env.REDIS_ENABLED === 'true';

let redisClient;

if (REDIS_ENABLED) {
  redisClient = redis.createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 10) {
          console.error('Redis reconnection failed after 10 attempts');
          return new Error('Redis reconnection limit exceeded');
        }
        return retries * 100; // Exponential backoff
      }
    }
  });

  redisClient.on('error', (err) => {
    console.error('Redis Client Error:', err.message);
  });

  redisClient.on('ready', () => {
    console.log('✓ Redis Client Ready');
  });
} else {
  // In-memory stub with the subset of the Redis API this app uses.
  const store = new Map();
  redisClient = {
    isReady: false,
    isStub: true,
    connect: async () => {},
    quit: async () => {},
    get: async (key) => {
      const entry = store.get(key);
      if (!entry) return null;
      if (entry.expiresAt && entry.expiresAt < Date.now()) {
        store.delete(key);
        return null;
      }
      return entry.value;
    },
    set: async (key, value) => {
      store.set(key, { value });
      return 'OK';
    },
    setEx: async (key, ttlSeconds, value) => {
      store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
      return 'OK';
    },
    del: async (key) => {
      store.delete(key);
      return 1;
    }
  };
}

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  await redisClient.quit();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  await redisClient.quit();
  process.exit(0);
});

module.exports = {
  prisma,
  redisClient
};
