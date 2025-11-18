import { Platform, TrendType } from '@prisma/client';
import { logger } from '../utils/logger';

export interface CollectedTrend {
  platform: Platform;
  trendIdentifier: string;
  trendType: TrendType;
  metricValue: number;
  metricType: string;
  previousValue?: number;
  region: string;
  category?: string;
  nicheTags: string[];
  sourceUrl?: string;
  thumbnailUrl?: string;
  exampleContent?: Record<string, unknown>;
}

export abstract class BaseCollector {
  protected name: string;
  protected platform: Platform;
  protected isRunning: boolean = false;

  constructor(name: string, platform: Platform) {
    this.name = name;
    this.platform = platform;
  }

  abstract collect(): Promise<CollectedTrend[]>;

  async run(): Promise<CollectedTrend[]> {
    if (this.isRunning) {
      logger.warn(`${this.name} collector is already running`);
      return [];
    }

    this.isRunning = true;
    logger.info(`Starting ${this.name} collector`);

    try {
      const trends = await this.collect();
      logger.info(`${this.name} collector found ${trends.length} trends`);
      return trends;
    } catch (error) {
      logger.error(`${this.name} collector failed`, { error });
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  protected normalizeHashtag(tag: string): string {
    return tag.toLowerCase().replace(/^#/, '').trim();
  }

  protected extractNicheTags(text: string): string[] {
    const nicheKeywords: Record<string, string[]> = {
      gaming: ['game', 'gaming', 'gamer', 'esports', 'twitch', 'stream'],
      tech: ['tech', 'ai', 'coding', 'programming', 'software', 'app'],
      beauty: ['makeup', 'beauty', 'skincare', 'cosmetics', 'fashion'],
      fitness: ['fitness', 'workout', 'gym', 'health', 'diet', 'nutrition'],
      food: ['food', 'cooking', 'recipe', 'chef', 'restaurant', 'eat'],
      music: ['music', 'song', 'artist', 'album', 'concert', 'band'],
      comedy: ['funny', 'comedy', 'humor', 'joke', 'meme', 'lol'],
      education: ['learn', 'education', 'tutorial', 'howto', 'guide'],
      business: ['business', 'entrepreneur', 'startup', 'finance', 'money'],
      lifestyle: ['lifestyle', 'vlog', 'daily', 'life', 'routine'],
      sports: ['sports', 'football', 'basketball', 'soccer', 'nba', 'nfl'],
      news: ['news', 'breaking', 'politics', 'world', 'current'],
      entertainment: ['celebrity', 'movie', 'tv', 'show', 'entertainment'],
    };

    const tags: string[] = [];
    const lowerText = text.toLowerCase();

    for (const [niche, keywords] of Object.entries(nicheKeywords)) {
      if (keywords.some(keyword => lowerText.includes(keyword))) {
        tags.push(niche);
      }
    }

    return tags;
  }
}
