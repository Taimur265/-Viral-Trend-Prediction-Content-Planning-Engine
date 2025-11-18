import axios from 'axios';
import { Platform, TrendType } from '@prisma/client';
import { BaseCollector, CollectedTrend } from './base';
import { config } from '../config';
import { logger } from '../utils/logger';

interface TwitterTrend {
  name: string;
  url: string;
  tweet_volume: number | null;
  promoted_content: boolean | null;
}

interface TwitterTrendsResponse {
  data: {
    trends: TwitterTrend[];
  }[];
}

const WOEID_MAP: Record<string, number> = {
  worldwide: 1,
  us: 23424977,
  uk: 23424975,
  canada: 23424775,
  australia: 23424748,
};

export class TwitterCollector extends BaseCollector {
  private bearerToken: string;
  private baseUrl = 'https://api.twitter.com/1.1';

  constructor() {
    super('Twitter', Platform.TWITTER);
    this.bearerToken = config.twitterBearerToken || '';
  }

  async collect(): Promise<CollectedTrend[]> {
    if (!this.bearerToken) {
      logger.warn('Twitter Bearer Token not configured');
      return [];
    }

    const trends: CollectedTrend[] = [];

    for (const [region, woeid] of Object.entries(WOEID_MAP)) {
      try {
        const regionTrends = await this.fetchTrends(woeid, region);
        trends.push(...regionTrends);
      } catch (error) {
        logger.error(`Failed to fetch Twitter trends for ${region}`, { error });
      }
    }

    return trends;
  }

  private async fetchTrends(woeid: number, region: string): Promise<CollectedTrend[]> {
    const response = await axios.get<TwitterTrendsResponse>(
      `${this.baseUrl}/trends/place.json`,
      {
        params: { id: woeid },
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
        },
      }
    );

    const trends = response.data[0]?.trends || [];

    return trends
      .filter(trend => !trend.promoted_content)
      .map(trend => this.transformTrend(trend, region));
  }

  private transformTrend(trend: TwitterTrend, region: string): CollectedTrend {
    const isHashtag = trend.name.startsWith('#');

    return {
      platform: Platform.TWITTER,
      trendIdentifier: this.normalizeHashtag(trend.name),
      trendType: isHashtag ? TrendType.HASHTAG : TrendType.TOPIC,
      metricValue: trend.tweet_volume || 0,
      metricType: 'tweets',
      region,
      nicheTags: this.extractNicheTags(trend.name),
      sourceUrl: trend.url,
      exampleContent: {
        originalName: trend.name,
        tweetVolume: trend.tweet_volume,
      },
    };
  }
}
