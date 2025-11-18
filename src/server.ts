import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { CronJob } from 'cron';
import { config } from './config';
import { logger } from './utils/logger';
import routes from './api/routes';
import { CollectorRunner } from './collectors/runner';
import { TrendProcessor } from './analysis/trendProcessor';
import { TrendMatcher } from './matching/trendMatcher';
import { NotificationService } from './notifications/notifier';
import { TrendPredictor } from './analysis/predictor';

const app = express();
const server = createServer(app);
const io = new SocketServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
  },
});

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api', routes);

// Socket.io for real-time updates
io.on('connection', socket => {
  logger.info(`Socket connected: ${socket.id}`);

  socket.on('subscribe:trends', () => {
    socket.join('trends');
  });

  socket.on('subscribe:user', (userId: string) => {
    socket.join(`user:${userId}`);
  });

  socket.on('disconnect', () => {
    logger.info(`Socket disconnected: ${socket.id}`);
  });
});

// Initialize services
const collectorRunner = new CollectorRunner();
const trendProcessor = new TrendProcessor();
const trendMatcher = new TrendMatcher();
const notificationService = new NotificationService();
const trendPredictor = new TrendPredictor();

// Schedule jobs
function scheduleJobs(): void {
  // Collect trends every 5 minutes
  new CronJob('*/5 * * * *', async () => {
    try {
      await collectorRunner.runOnce();
      await trendProcessor.processRawTrends();
      await trendPredictor.updateAllPredictions();
      await trendMatcher.updateMatchesForAllProfiles();

      // Emit update to connected clients
      io.to('trends').emit('trends:updated');
    } catch (error) {
      logger.error('Scheduled job failed', { error });
    }
  }).start();

  // Process alerts every 15 minutes
  new CronJob('*/15 * * * *', async () => {
    try {
      await notificationService.processTrendAlerts();
    } catch (error) {
      logger.error('Alert processing failed', { error });
    }
  }).start();

  // Reset daily counters at midnight
  new CronJob('0 0 * * *', async () => {
    try {
      await notificationService.resetDailyCounters();
    } catch (error) {
      logger.error('Counter reset failed', { error });
    }
  }).start();

  logger.info('Scheduled jobs started');
}

// Start server
async function start(): Promise<void> {
  try {
    server.listen(config.port, () => {
      logger.info(`Server running on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
    });

    if (config.nodeEnv === 'production') {
      scheduleJobs();
    }

    // Initial data collection in development
    if (config.nodeEnv === 'development') {
      logger.info('Running initial data collection...');
      // Uncomment to run on startup:
      // await collectorRunner.runOnce();
      // await trendProcessor.processRawTrends();
    }
  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

start();

export { app, server, io };
