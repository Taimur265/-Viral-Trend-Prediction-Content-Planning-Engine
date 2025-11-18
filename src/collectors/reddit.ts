import axios from 'axios';
import { Platform, TrendType } from '@prisma/client';
import { BaseCollector, CollectedTrend } from './base';
import { config } from '../config';
import { logger } from '../utils/logger';

interface RedditPost {
  data: {
    id: string;
    title: string;
    subreddit: string;
    ups: number;
    num_comments: number;
    url: string;
    permalink: string;
    thumbnail: string;
    created_utc: number;
  };
}

interface RedditResponse {
  data: {
    children: RedditPost[];
  };
}

const SUBREDDITS_TO_MONITOR = [
  'all',
  'popular',
  'news',
  'technology',
  'gaming',
  'videos',
  'funny',
  'worldnews',
  'movies',
  'music',
  'todayilearned',
  'science',
  'aww',
  'dataisbeautiful',
];

export class RedditCollector extends BaseCollector {
  private clientId: string;
  private clientSecret: string;
  private accessToken: string | null = null;

  constructor() {
    super('Reddit', Platform.MULTI_PLATFORM);
    this.clientId = config.redditClientId || '';
    this.clientSecret = config.redditClientSecret || '';
  }

  async collect(): Promise<CollectedTrend[]> {
    if (!this.clientId || !this.clientSecret) {
      logger.warn('Reddit credentials not configured');
      return [];
    }

    await this.authenticate();

    const trends: CollectedTrend[] = [];

    for (const subreddit of SUBREDDITS_TO_MONITOR) {
      try {
        const posts = await this.fetchRisingPosts(subreddit);
        trends.push(...posts);
      } catch (error) {
        logger.error(`Failed to fetch Reddit trends for r/${subreddit}`, { error });
      }
    }

    return trends;
  }

  private async authenticate(): Promise<void> {
    const response = await axios.post(
      'https://www.reddit.com/api/v1/access_token',
      'grant_type=client_credentials',
      {
        auth: {
          username: this.clientId,
          password: this.clientSecret,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'TrendEngine/1.0',
        },
      }
    );

    this.accessToken = response.data.access_token;
  }

  private async fetchRisingPosts(subreddit: string): Promise<CollectedTrend[]> {
    if (!this.accessToken) {
      throw new Error('Not authenticated');
    }

    const response = await axios.get<RedditResponse>(
      `https://oauth.reddit.com/r/${subreddit}/rising`,
      {
        params: { limit: 25 },
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'User-Agent': 'TrendEngine/1.0',
        },
      }
    );

    return response.data.data.children.map(post =>
      this.transformPost(post.data, subreddit)
    );
  }

  private transformPost(
    post: RedditPost['data'],
    subreddit: string
  ): CollectedTrend {
    const nicheTags = [
      ...this.extractNicheTags(post.title),
      this.mapSubredditToNiche(post.subreddit),
    ].filter(Boolean) as string[];

    return {
      platform: Platform.MULTI_PLATFORM,
      trendIdentifier: post.id,
      trendType: TrendType.TOPIC,
      metricValue: post.ups + post.num_comments * 2,
      metricType: 'engagement',
      region: 'global',
      category: post.subreddit,
      nicheTags: [...new Set(nicheTags)],
      sourceUrl: `https://reddit.com${post.permalink}`,
      thumbnailUrl: post.thumbnail !== 'self' ? post.thumbnail : undefined,
      exampleContent: {
        title: post.title,
        subreddit: post.subreddit,
        upvotes: post.ups,
        comments: post.num_comments,
        createdAt: new Date(post.created_utc * 1000).toISOString(),
      },
    };
  }

  private mapSubredditToNiche(subreddit: string): string | null {
    const nicheMap: Record<string, string> = {
      technology: 'tech',
      programming: 'tech',
      gaming: 'gaming',
      games: 'gaming',
      fitness: 'fitness',
      food: 'food',
      cooking: 'food',
      music: 'music',
      movies: 'entertainment',
      television: 'entertainment',
      sports: 'sports',
      news: 'news',
      worldnews: 'news',
      funny: 'comedy',
      memes: 'comedy',
      science: 'education',
      todayilearned: 'education',
    };

    return nicheMap[subreddit.toLowerCase()] || null;
  }
}
