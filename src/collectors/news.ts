import axios from 'axios';
import puppeteer from 'puppeteer';
import { Platform, TrendType } from '@prisma/client';
import { BaseCollector, CollectedTrend } from './base';
import { config } from '../config';
import { logger } from '../utils/logger';

interface NewsItem {
  title: string;
  url: string;
  source: string;
  timestamp?: string;
  category?: string;
}

const NEWS_SOURCES = [
  {
    name: 'Google News',
    url: 'https://news.google.com/topics/CAAqJggKIiBDQkFTRWdvSUwyMHZNRFZxYUdjU0FtVnVHZ0pWVXlnQVAB',
    selector: 'article h3',
  },
  {
    name: 'Hacker News',
    url: 'https://news.ycombinator.com/',
    selector: '.titleline > a',
  },
];

export class NewsCollector extends BaseCollector {
  constructor() {
    super('News', Platform.MULTI_PLATFORM);
  }

  async collect(): Promise<CollectedTrend[]> {
    const trends: CollectedTrend[] = [];

    // Collect from Hacker News API (more reliable)
    try {
      const hnTrends = await this.collectHackerNews();
      trends.push(...hnTrends);
    } catch (error) {
      logger.error('Failed to collect Hacker News trends', { error });
    }

    // Collect from news sources via scraping
    for (const source of NEWS_SOURCES) {
      try {
        const sourceTrends = await this.scrapeNewsSource(source);
        trends.push(...sourceTrends);
      } catch (error) {
        logger.error(`Failed to scrape ${source.name}`, { error });
      }
    }

    return trends;
  }

  private async collectHackerNews(): Promise<CollectedTrend[]> {
    // Fetch top stories from HN API
    const topStoriesResponse = await axios.get<number[]>(
      'https://hacker-news.firebaseio.com/v0/topstories.json'
    );

    const topStoryIds = topStoriesResponse.data.slice(0, 30);

    const stories = await Promise.all(
      topStoryIds.map(async id => {
        const storyResponse = await axios.get(
          `https://hacker-news.firebaseio.com/v0/item/${id}.json`
        );
        return storyResponse.data;
      })
    );

    return stories
      .filter(story => story && story.title)
      .map(story => this.transformHNStory(story));
  }

  private transformHNStory(story: {
    id: number;
    title: string;
    url?: string;
    score: number;
    descendants?: number;
    time: number;
  }): CollectedTrend {
    return {
      platform: Platform.MULTI_PLATFORM,
      trendIdentifier: `hn-${story.id}`,
      trendType: TrendType.NEWS,
      metricValue: story.score + (story.descendants || 0) * 2,
      metricType: 'engagement',
      region: 'global',
      category: 'tech',
      nicheTags: ['tech', ...this.extractNicheTags(story.title)],
      sourceUrl: story.url || `https://news.ycombinator.com/item?id=${story.id}`,
      exampleContent: {
        title: story.title,
        source: 'Hacker News',
        score: story.score,
        comments: story.descendants || 0,
        timestamp: new Date(story.time * 1000).toISOString(),
      },
    };
  }

  private async scrapeNewsSource(source: {
    name: string;
    url: string;
    selector: string;
  }): Promise<CollectedTrend[]> {
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        config.proxyUrl ? `--proxy-server=${config.proxyUrl}` : '',
      ].filter(Boolean),
    });

    try {
      const page = await browser.newPage();
      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      );

      await page.goto(source.url, {
        waitUntil: 'networkidle2',
        timeout: 30000,
      });

      const items = await page.evaluate((selector: string) => {
        const elements = document.querySelectorAll(selector);
        return Array.from(elements)
          .slice(0, 20)
          .map((el, index) => ({
            title: el.textContent?.trim() || '',
            url: (el as HTMLAnchorElement).href || '',
            index,
          }));
      }, source.selector);

      return items
        .filter(item => item.title)
        .map(item => this.transformNewsItem(item, source.name));
    } finally {
      await browser.close();
    }
  }

  private transformNewsItem(
    item: { title: string; url: string; index: number },
    sourceName: string
  ): CollectedTrend {
    // Higher rank = higher metric (inverted index)
    const metric = (20 - item.index) * 100;

    return {
      platform: Platform.MULTI_PLATFORM,
      trendIdentifier: `news-${Buffer.from(item.title).toString('base64').slice(0, 32)}`,
      trendType: TrendType.NEWS,
      metricValue: metric,
      metricType: 'ranking',
      region: 'global',
      nicheTags: this.extractNicheTags(item.title),
      sourceUrl: item.url,
      exampleContent: {
        title: item.title,
        source: sourceName,
      },
    };
  }
}
