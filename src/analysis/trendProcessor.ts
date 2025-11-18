import { prisma } from '../lib/prisma';
import { TrendStatus, TrendLifecycle, Platform } from '@prisma/client';
import { logger } from '../utils/logger';

interface ProcessedTrendData {
  normalizedName: string;
  displayName: string;
  platforms: Platform[];
  primaryPlatform: Platform;
  velocityScore: number;
  saturationLevel: number;
  longevityScore: number;
  viralityScore: number;
  status: TrendStatus;
  lifecycle: TrendLifecycle;
  nicheTags: string[];
  totalEngagement: number;
  growthRate: number;
}

export class TrendProcessor {
  async processRawTrends(): Promise<void> {
    logger.info('Starting trend processing');

    // Get unprocessed raw trends grouped by identifier
    const rawTrends = await prisma.rawTrendData.findMany({
      where: {
        processedTrendId: null,
      },
      orderBy: {
        collectedAt: 'desc',
      },
    });

    // Group by normalized identifier
    const grouped = this.groupTrends(rawTrends);

    for (const [key, trends] of Object.entries(grouped)) {
      try {
        await this.processGroup(key, trends);
      } catch (error) {
        logger.error(`Failed to process trend group: ${key}`, { error });
      }
    }

    logger.info(`Processed ${Object.keys(grouped).length} trend groups`);
  }

  private groupTrends(
    rawTrends: Array<{
      id: string;
      trendIdentifier: string;
      platform: Platform;
      metricValue: number;
      region: string;
      nicheTags: string[];
      category: string | null;
      collectedAt: Date;
      exampleContent: unknown;
      thumbnailUrl: string | null;
    }>
  ): Record<string, typeof rawTrends> {
    const groups: Record<string, typeof rawTrends> = {};

    for (const trend of rawTrends) {
      const key = this.normalizeIdentifier(trend.trendIdentifier);
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(trend);
    }

    return groups;
  }

  private normalizeIdentifier(identifier: string): string {
    return identifier
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  private async processGroup(
    normalizedName: string,
    rawTrends: Array<{
      id: string;
      trendIdentifier: string;
      platform: Platform;
      metricValue: number;
      region: string;
      nicheTags: string[];
      category: string | null;
      collectedAt: Date;
      exampleContent: unknown;
      thumbnailUrl: string | null;
    }>
  ): Promise<void> {
    // Calculate aggregate metrics
    const totalEngagement = rawTrends.reduce((sum, t) => sum + t.metricValue, 0);
    const platforms = [...new Set(rawTrends.map(t => t.platform))];
    const primaryPlatform = this.getPrimaryPlatform(rawTrends);

    // Calculate velocity (growth rate)
    const velocityScore = await this.calculateVelocity(normalizedName, totalEngagement);

    // Calculate saturation
    const saturationLevel = this.calculateSaturation(rawTrends);

    // Predict longevity
    const longevityScore = this.predictLongevity(rawTrends, velocityScore);

    // Calculate overall virality score
    const viralityScore = this.calculateViralityScore(
      velocityScore,
      saturationLevel,
      longevityScore,
      totalEngagement
    );

    // Determine status and lifecycle
    const status = this.determineStatus(velocityScore, saturationLevel);
    const lifecycle = this.determineLifecycle(velocityScore, saturationLevel, viralityScore);

    // Aggregate niche tags
    const nicheTags = [...new Set(rawTrends.flatMap(t => t.nicheTags))];

    // Get display name from first trend
    const displayName = rawTrends[0].trendIdentifier;

    // Get thumbnail
    const thumbnailUrl = rawTrends.find(t => t.thumbnailUrl)?.thumbnailUrl;

    // Upsert processed trend
    const processedTrend = await prisma.processedTrend.upsert({
      where: {
        normalizedName_primaryPlatform: {
          normalizedName,
          primaryPlatform,
        },
      },
      create: {
        normalizedName,
        displayName,
        platforms,
        primaryPlatform,
        firstDetectedAt: rawTrends[rawTrends.length - 1].collectedAt,
        velocityScore,
        saturationLevel,
        longevityScore,
        viralityScore,
        status,
        lifecycle,
        nicheTags,
        totalEngagement,
        growthRate: velocityScore / 10,
        thumbnailUrl,
        category: rawTrends[0].category,
      },
      update: {
        lastUpdatedAt: new Date(),
        velocityScore,
        saturationLevel,
        longevityScore,
        viralityScore,
        status,
        lifecycle,
        totalEngagement,
        growthRate: velocityScore / 10,
        platforms,
      },
    });

    // Link raw trends to processed trend
    await prisma.rawTrendData.updateMany({
      where: {
        id: { in: rawTrends.map(t => t.id) },
      },
      data: {
        processedTrendId: processedTrend.id,
      },
    });

    // Save velocity history
    await prisma.velocityHistory.create({
      data: {
        trendId: processedTrend.id,
        velocityScore,
        saturationLevel,
        totalEngagement,
      },
    });
  }

  private getPrimaryPlatform(
    trends: Array<{ platform: Platform; metricValue: number }>
  ): Platform {
    const platformEngagement: Record<string, number> = {};

    for (const trend of trends) {
      platformEngagement[trend.platform] =
        (platformEngagement[trend.platform] || 0) + trend.metricValue;
    }

    let maxPlatform = trends[0].platform;
    let maxValue = 0;

    for (const [platform, value] of Object.entries(platformEngagement)) {
      if (value > maxValue) {
        maxValue = value;
        maxPlatform = platform as Platform;
      }
    }

    return maxPlatform;
  }

  private async calculateVelocity(
    normalizedName: string,
    currentEngagement: number
  ): Promise<number> {
    // Get previous engagement data
    const previousTrend = await prisma.processedTrend.findFirst({
      where: {
        normalizedName,
      },
      select: {
        totalEngagement: true,
        lastUpdatedAt: true,
      },
    });

    if (!previousTrend) {
      // New trend - high velocity if engagement is significant
      return Math.min(100, (currentEngagement / 10000) * 100);
    }

    const hoursSinceUpdate =
      (Date.now() - previousTrend.lastUpdatedAt.getTime()) / (1000 * 60 * 60);

    if (hoursSinceUpdate < 0.1) {
      return 50; // No change
    }

    const growth = currentEngagement - previousTrend.totalEngagement;
    const growthRate = (growth / previousTrend.totalEngagement) * 100;
    const hourlyGrowth = growthRate / hoursSinceUpdate;

    // Normalize to 0-100 scale
    return Math.max(0, Math.min(100, hourlyGrowth * 10 + 50));
  }

  private calculateSaturation(
    trends: Array<{ platform: Platform; region: string }>
  ): number {
    const uniquePlatforms = new Set(trends.map(t => t.platform)).size;
    const uniqueRegions = new Set(trends.map(t => t.region)).size;

    // More platforms and regions = higher saturation
    const platformScore = (uniquePlatforms / 7) * 50; // Max 7 platforms
    const regionScore = (uniqueRegions / 10) * 50; // Assume max 10 regions

    return Math.min(100, platformScore + regionScore);
  }

  private predictLongevity(
    trends: Array<{ category: string | null; nicheTags: string[] }>,
    velocity: number
  ): number {
    // Higher velocity trends often burn out faster
    let score = 100 - velocity * 0.3;

    // Certain niches have longer-lasting trends
    const longevityNiches = ['education', 'business', 'tech', 'fitness'];
    const hasLongevityNiche = trends.some(t =>
      t.nicheTags.some(tag => longevityNiches.includes(tag))
    );

    if (hasLongevityNiche) {
      score += 20;
    }

    // Flash trend niches
    const flashNiches = ['comedy', 'news', 'entertainment'];
    const hasFlashNiche = trends.some(t =>
      t.nicheTags.some(tag => flashNiches.includes(tag))
    );

    if (hasFlashNiche) {
      score -= 15;
    }

    return Math.max(0, Math.min(100, score));
  }

  private calculateViralityScore(
    velocity: number,
    saturation: number,
    longevity: number,
    engagement: number
  ): number {
    // Weight factors
    const velocityWeight = 0.35;
    const saturationWeight = 0.15; // Lower saturation is better for opportunity
    const longevityWeight = 0.20;
    const engagementWeight = 0.30;

    // Normalize engagement to 0-100
    const engagementScore = Math.min(100, (engagement / 100000) * 100);

    // Invert saturation (less saturated = better opportunity)
    const opportunityFromSaturation = 100 - saturation;

    return (
      velocity * velocityWeight +
      opportunityFromSaturation * saturationWeight +
      longevity * longevityWeight +
      engagementScore * engagementWeight
    );
  }

  private determineStatus(velocity: number, saturation: number): TrendStatus {
    if (velocity > 80 && saturation < 30) {
      return TrendStatus.EMERGING;
    } else if (velocity > 60) {
      return TrendStatus.RISING;
    } else if (velocity > 40 && saturation > 60) {
      return TrendStatus.PEAKING;
    } else if (velocity < 30) {
      return TrendStatus.DECLINING;
    } else {
      return TrendStatus.RISING;
    }
  }

  private determineLifecycle(
    velocity: number,
    saturation: number,
    virality: number
  ): TrendLifecycle {
    if (saturation < 20 && velocity > 60) {
      return TrendLifecycle.EARLY;
    } else if (saturation < 40 && velocity > 40) {
      return TrendLifecycle.GROWING;
    } else if (saturation > 70) {
      return TrendLifecycle.SATURATED;
    } else if (velocity < 20) {
      return TrendLifecycle.FADING;
    } else {
      return TrendLifecycle.MAINSTREAM;
    }
  }
}
