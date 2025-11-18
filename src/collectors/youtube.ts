import axios from 'axios';
import { Platform, TrendType } from '@prisma/client';
import { BaseCollector, CollectedTrend } from './base';
import { config } from '../config';
import { logger } from '../utils/logger';

interface YouTubeVideo {
  id: string;
  snippet: {
    title: string;
    description: string;
    thumbnails: {
      high?: { url: string };
      medium?: { url: string };
    };
    categoryId: string;
    tags?: string[];
  };
  statistics: {
    viewCount: string;
    likeCount?: string;
    commentCount?: string;
  };
}

interface YouTubeTrendingResponse {
  items: YouTubeVideo[];
  nextPageToken?: string;
}

const CATEGORY_MAP: Record<string, string> = {
  '1': 'Film & Animation',
  '2': 'Autos & Vehicles',
  '10': 'Music',
  '15': 'Pets & Animals',
  '17': 'Sports',
  '18': 'Short Movies',
  '19': 'Travel & Events',
  '20': 'Gaming',
  '21': 'Videoblogging',
  '22': 'People & Blogs',
  '23': 'Comedy',
  '24': 'Entertainment',
  '25': 'News & Politics',
  '26': 'Howto & Style',
  '27': 'Education',
  '28': 'Science & Technology',
  '29': 'Nonprofits & Activism',
  '30': 'Movies',
  '31': 'Anime/Animation',
  '32': 'Action/Adventure',
  '33': 'Classics',
  '34': 'Comedy',
  '35': 'Documentary',
  '36': 'Drama',
  '37': 'Family',
  '38': 'Foreign',
  '39': 'Horror',
  '40': 'Sci-Fi/Fantasy',
  '41': 'Thriller',
  '42': 'Shorts',
  '43': 'Shows',
  '44': 'Trailers',
};

export class YouTubeCollector extends BaseCollector {
  private apiKey: string;
  private baseUrl = 'https://www.googleapis.com/youtube/v3';

  constructor() {
    super('YouTube', Platform.YOUTUBE);
    this.apiKey = config.youtubeApiKey || '';
  }

  async collect(): Promise<CollectedTrend[]> {
    if (!this.apiKey) {
      logger.warn('YouTube API key not configured');
      return [];
    }

    const trends: CollectedTrend[] = [];
    const regions = ['US', 'GB', 'CA', 'AU'];

    for (const region of regions) {
      try {
        const regionTrends = await this.fetchTrendingVideos(region);
        trends.push(...regionTrends);
      } catch (error) {
        logger.error(`Failed to fetch YouTube trends for ${region}`, { error });
      }
    }

    return trends;
  }

  private async fetchTrendingVideos(region: string): Promise<CollectedTrend[]> {
    const response = await axios.get<YouTubeTrendingResponse>(
      `${this.baseUrl}/videos`,
      {
        params: {
          part: 'snippet,statistics',
          chart: 'mostPopular',
          regionCode: region,
          maxResults: 50,
          key: this.apiKey,
        },
      }
    );

    return response.data.items.map(video => this.transformVideo(video, region));
  }

  private transformVideo(video: YouTubeVideo, region: string): CollectedTrend {
    const category = CATEGORY_MAP[video.snippet.categoryId] || 'Other';
    const tags = video.snippet.tags || [];
    const title = video.snippet.title;

    const nicheTags = [
      ...this.extractNicheTags(title),
      ...this.extractNicheTags(video.snippet.description),
      ...tags.flatMap(tag => this.extractNicheTags(tag)),
    ];

    return {
      platform: Platform.YOUTUBE,
      trendIdentifier: video.id,
      trendType: TrendType.VIDEO,
      metricValue: parseInt(video.statistics.viewCount) || 0,
      metricType: 'views',
      region: region.toLowerCase(),
      category,
      nicheTags: [...new Set(nicheTags)],
      sourceUrl: `https://www.youtube.com/watch?v=${video.id}`,
      thumbnailUrl: video.snippet.thumbnails.high?.url || video.snippet.thumbnails.medium?.url,
      exampleContent: {
        title,
        description: video.snippet.description.substring(0, 500),
        tags,
        likes: video.statistics.likeCount,
        comments: video.statistics.commentCount,
      },
    };
  }
}
