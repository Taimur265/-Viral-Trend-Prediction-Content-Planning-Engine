import puppeteer from 'puppeteer';
import { Platform, TrendType } from '@prisma/client';
import { BaseCollector, CollectedTrend } from './base';
import { config } from '../config';
import { logger } from '../utils/logger';

interface TikTokTrend {
  id: string;
  title: string;
  description: string;
  viewCount: number;
  type: 'hashtag' | 'sound' | 'effect';
  thumbnailUrl?: string;
}

export class TikTokCollector extends BaseCollector {
  constructor() {
    super('TikTok', Platform.TIKTOK);
  }

  async collect(): Promise<CollectedTrend[]> {
    const trends: CollectedTrend[] = [];

    try {
      const hashtagTrends = await this.collectHashtags();
      trends.push(...hashtagTrends);
    } catch (error) {
      logger.error('Failed to collect TikTok hashtag trends', { error });
    }

    try {
      const soundTrends = await this.collectSounds();
      trends.push(...soundTrends);
    } catch (error) {
      logger.error('Failed to collect TikTok sound trends', { error });
    }

    return trends;
  }

  private async collectHashtags(): Promise<CollectedTrend[]> {
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        config.proxyUrl ? `--proxy-server=${config.proxyUrl}` : '',
      ].filter(Boolean),
    });

    try {
      const page = await browser.newPage();
      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      );

      // TikTok Creative Center trending hashtags
      await page.goto('https://www.tiktok.com/discover', {
        waitUntil: 'networkidle2',
        timeout: 30000,
      });

      // Extract trending hashtags from the discover page
      const hashtags = await page.evaluate(() => {
        const trends: TikTokTrend[] = [];
        const elements = document.querySelectorAll('[data-e2e="challenge-item"]');

        elements.forEach((el, index) => {
          const titleEl = el.querySelector('[data-e2e="challenge-title"]');
          const viewsEl = el.querySelector('[data-e2e="challenge-views"]');

          if (titleEl) {
            trends.push({
              id: `hashtag-${index}`,
              title: titleEl.textContent || '',
              description: '',
              viewCount: parseInt(viewsEl?.textContent?.replace(/[^0-9]/g, '') || '0'),
              type: 'hashtag',
            });
          }
        });

        return trends;
      });

      return hashtags.map(hashtag => this.transformTrend(hashtag));
    } finally {
      await browser.close();
    }
  }

  private async collectSounds(): Promise<CollectedTrend[]> {
    // In production, this would scrape TikTok's trending sounds
    // For now, returning empty as it requires more complex scraping
    logger.info('Sound collection placeholder - implement with TikTok API or enhanced scraping');
    return [];
  }

  private transformTrend(trend: TikTokTrend): CollectedTrend {
    const trendType = trend.type === 'hashtag'
      ? TrendType.HASHTAG
      : trend.type === 'sound'
        ? TrendType.SOUND
        : TrendType.EFFECT;

    return {
      platform: Platform.TIKTOK,
      trendIdentifier: trend.id,
      trendType,
      metricValue: trend.viewCount,
      metricType: 'views',
      region: 'global',
      category: undefined,
      nicheTags: this.extractNicheTags(trend.title + ' ' + trend.description),
      sourceUrl: `https://www.tiktok.com/tag/${encodeURIComponent(trend.title)}`,
      thumbnailUrl: trend.thumbnailUrl,
      exampleContent: {
        title: trend.title,
        description: trend.description,
      },
    };
  }
}
