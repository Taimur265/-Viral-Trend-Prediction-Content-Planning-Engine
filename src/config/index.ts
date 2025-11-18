import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  // Server
  port: z.number().default(3001),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  jwtSecret: z.string().min(32),

  // Database
  databaseUrl: z.string().url(),
  redisUrl: z.string().url(),

  // API Keys
  anthropicApiKey: z.string().optional(),
  youtubeApiKey: z.string().optional(),
  twitterBearerToken: z.string().optional(),
  redditClientId: z.string().optional(),
  redditClientSecret: z.string().optional(),

  // Notifications
  pusher: z.object({
    appId: z.string().optional(),
    key: z.string().optional(),
    secret: z.string().optional(),
    cluster: z.string().optional(),
  }),
  smtp: z.object({
    host: z.string().optional(),
    port: z.number().optional(),
    user: z.string().optional(),
    pass: z.string().optional(),
    from: z.string().optional(),
  }),

  // Scraping
  proxyUrl: z.string().optional(),
  scrapingIntervalMs: z.number().default(300000),

  // Feature Flags
  features: z.object({
    tiktokScraper: z.boolean().default(true),
    youtubeApi: z.boolean().default(true),
    twitterApi: z.boolean().default(true),
    redditApi: z.boolean().default(true),
    googleTrends: z.boolean().default(true),
    newsScraper: z.boolean().default(true),
  }),
});

const rawConfig = {
  port: parseInt(process.env.PORT || '3001'),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'development-secret-key-change-in-production',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://localhost:5432/trend_engine',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  youtubeApiKey: process.env.YOUTUBE_API_KEY,
  twitterBearerToken: process.env.TWITTER_BEARER_TOKEN,
  redditClientId: process.env.REDDIT_CLIENT_ID,
  redditClientSecret: process.env.REDDIT_CLIENT_SECRET,

  pusher: {
    appId: process.env.PUSHER_APP_ID,
    key: process.env.PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.PUSHER_CLUSTER,
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM,
  },

  proxyUrl: process.env.PROXY_URL,
  scrapingIntervalMs: parseInt(process.env.SCRAPING_INTERVAL_MS || '300000'),

  features: {
    tiktokScraper: process.env.ENABLE_TIKTOK_SCRAPER !== 'false',
    youtubeApi: process.env.ENABLE_YOUTUBE_API !== 'false',
    twitterApi: process.env.ENABLE_TWITTER_API !== 'false',
    redditApi: process.env.ENABLE_REDDIT_API !== 'false',
    googleTrends: process.env.ENABLE_GOOGLE_TRENDS !== 'false',
    newsScraper: process.env.ENABLE_NEWS_SCRAPER !== 'false',
  },
};

export const config = configSchema.parse(rawConfig);

export type Config = z.infer<typeof configSchema>;
