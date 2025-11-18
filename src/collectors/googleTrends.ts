import googleTrends from 'google-trends-api';
import { Platform, TrendType } from '@prisma/client';
import { BaseCollector, CollectedTrend } from './base';
import { logger } from '../utils/logger';

interface DailyTrend {
  title: {
    query: string;
    exploreLink: string;
  };
  formattedTraffic: string;
  relatedQueries: { query: string }[];
  image?: {
    imageUrl: string;
  };
  articles?: {
    title: string;
    url: string;
  }[];
}

interface RealTimeTrend {
  title: string;
  entityNames: string[];
  articles: {
    articleTitle: string;
    url: string;
  }[];
}

export class GoogleTrendsCollector extends BaseCollector {
  constructor() {
    super('GoogleTrends', Platform.MULTI_PLATFORM);
  }

  async collect(): Promise<CollectedTrend[]> {
    const trends: CollectedTrend[] = [];

    try {
      const dailyTrends = await this.collectDailyTrends();
      trends.push(...dailyTrends);
    } catch (error) {
      logger.error('Failed to collect daily Google Trends', { error });
    }

    try {
      const realtimeTrends = await this.collectRealtimeTrends();
      trends.push(...realtimeTrends);
    } catch (error) {
      logger.error('Failed to collect realtime Google Trends', { error });
    }

    return trends;
  }

  private async collectDailyTrends(): Promise<CollectedTrend[]> {
    const regions = ['US', 'GB', 'CA', 'AU'];
    const allTrends: CollectedTrend[] = [];

    for (const geo of regions) {
      try {
        const result = await googleTrends.dailyTrends({ geo });
        const data = JSON.parse(result);
        const trendingSearches = data.default.trendingSearchesDays[0]?.trendingSearches || [];

        const trends = trendingSearches.map((trend: DailyTrend) =>
          this.transformDailyTrend(trend, geo)
        );

        allTrends.push(...trends);
      } catch (error) {
        logger.error(`Failed to fetch daily trends for ${geo}`, { error });
      }
    }

    return allTrends;
  }

  private async collectRealtimeTrends(): Promise<CollectedTrend[]> {
    const categories = ['all', 'e', 'b', 't', 's']; // all, entertainment, business, tech, sports
    const allTrends: CollectedTrend[] = [];

    for (const category of categories) {
      try {
        const result = await googleTrends.realTimeTrends({
          geo: 'US',
          category,
        });
        const data = JSON.parse(result);
        const stories = data.storySummaries?.trendingStories || [];

        const trends = stories.map((story: RealTimeTrend) =>
          this.transformRealtimeTrend(story, category)
        );

        allTrends.push(...trends);
      } catch (error) {
        logger.error(`Failed to fetch realtime trends for category ${category}`, { error });
      }
    }

    return allTrends;
  }

  private transformDailyTrend(trend: DailyTrend, geo: string): CollectedTrend {
    const traffic = this.parseTraffic(trend.formattedTraffic);

    return {
      platform: Platform.MULTI_PLATFORM,
      trendIdentifier: trend.title.query.toLowerCase().replace(/\s+/g, '-'),
      trendType: TrendType.KEYWORD,
      metricValue: traffic,
      metricType: 'searches',
      region: geo.toLowerCase(),
      nicheTags: this.extractNicheTags(trend.title.query),
      sourceUrl: `https://trends.google.com${trend.title.exploreLink}`,
      thumbnailUrl: trend.image?.imageUrl,
      exampleContent: {
        query: trend.title.query,
        traffic: trend.formattedTraffic,
        relatedQueries: trend.relatedQueries?.map(q => q.query) || [],
        articles: trend.articles?.map(a => ({ title: a.title, url: a.url })) || [],
      },
    };
  }

  private transformRealtimeTrend(trend: RealTimeTrend, category: string): CollectedTrend {
    const categoryNiche = this.categoryToNiche(category);

    return {
      platform: Platform.MULTI_PLATFORM,
      trendIdentifier: trend.title.toLowerCase().replace(/\s+/g, '-'),
      trendType: TrendType.NEWS,
      metricValue: trend.articles.length * 1000, // Approximate by article count
      metricType: 'articles',
      region: 'us',
      category: categoryNiche,
      nicheTags: [
        ...this.extractNicheTags(trend.title),
        categoryNiche,
      ].filter(Boolean) as string[],
      exampleContent: {
        title: trend.title,
        entities: trend.entityNames,
        articles: trend.articles.map(a => ({
          title: a.articleTitle,
          url: a.url,
        })),
      },
    };
  }

  private parseTraffic(traffic: string): number {
    const match = traffic.match(/([\d.]+)([KMB]?)\+?/);
    if (!match) return 0;

    const value = parseFloat(match[1]);
    const suffix = match[2];

    switch (suffix) {
      case 'K':
        return value * 1000;
      case 'M':
        return value * 1000000;
      case 'B':
        return value * 1000000000;
      default:
        return value;
    }
  }

  private categoryToNiche(category: string): string {
    const map: Record<string, string> = {
      all: 'general',
      e: 'entertainment',
      b: 'business',
      t: 'tech',
      s: 'sports',
    };
    return map[category] || 'general';
  }
}
