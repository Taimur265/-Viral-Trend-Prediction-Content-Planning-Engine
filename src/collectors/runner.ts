import { CronJob } from 'cron';
import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';
import { config } from '../config';
import { BaseCollector, CollectedTrend } from './base';
import { YouTubeCollector } from './youtube';
import { TikTokCollector } from './tiktok';
import { TwitterCollector } from './twitter';
import { RedditCollector } from './reddit';
import { GoogleTrendsCollector } from './googleTrends';
import { NewsCollector } from './news';

export class CollectorRunner {
  private collectors: BaseCollector[] = [];
  private cronJob: CronJob | null = null;

  constructor() {
    this.initializeCollectors();
  }

  private initializeCollectors(): void {
    if (config.features.youtubeApi) {
      this.collectors.push(new YouTubeCollector());
    }
    if (config.features.tiktokScraper) {
      this.collectors.push(new TikTokCollector());
    }
    if (config.features.twitterApi) {
      this.collectors.push(new TwitterCollector());
    }
    if (config.features.redditApi) {
      this.collectors.push(new RedditCollector());
    }
    if (config.features.googleTrends) {
      this.collectors.push(new GoogleTrendsCollector());
    }
    if (config.features.newsScraper) {
      this.collectors.push(new NewsCollector());
    }

    logger.info(`Initialized ${this.collectors.length} collectors`);
  }

  async runOnce(): Promise<void> {
    logger.info('Starting collection run');

    const allTrends: CollectedTrend[] = [];

    for (const collector of this.collectors) {
      try {
        const trends = await collector.run();
        allTrends.push(...trends);
      } catch (error) {
        logger.error(`Collector failed`, { error });
      }
    }

    if (allTrends.length > 0) {
      await this.saveTrends(allTrends);
    }

    logger.info(`Collection complete. Saved ${allTrends.length} trends`);
  }

  private async saveTrends(trends: CollectedTrend[]): Promise<void> {
    const batchSize = 100;

    for (let i = 0; i < trends.length; i += batchSize) {
      const batch = trends.slice(i, i + batchSize);

      await prisma.rawTrendData.createMany({
        data: batch.map(trend => ({
          platform: trend.platform,
          trendIdentifier: trend.trendIdentifier,
          trendType: trend.trendType,
          metricValue: trend.metricValue,
          metricType: trend.metricType,
          previousValue: trend.previousValue,
          region: trend.region,
          category: trend.category,
          nicheTags: trend.nicheTags,
          sourceUrl: trend.sourceUrl,
          thumbnailUrl: trend.thumbnailUrl,
          exampleContent: trend.exampleContent || {},
        })),
        skipDuplicates: true,
      });
    }
  }

  startScheduled(cronExpression = '*/5 * * * *'): void {
    this.cronJob = new CronJob(cronExpression, async () => {
      try {
        await this.runOnce();
      } catch (error) {
        logger.error('Scheduled collection failed', { error });
      }
    });

    this.cronJob.start();
    logger.info(`Collector scheduled with cron: ${cronExpression}`);
  }

  stop(): void {
    if (this.cronJob) {
      this.cronJob.stop();
      this.cronJob = null;
      logger.info('Collector stopped');
    }
  }
}

// Run directly if executed as main
if (require.main === module) {
  const runner = new CollectorRunner();
  runner.runOnce().catch(error => {
    logger.error('Collection failed', { error });
    process.exit(1);
  });
}
