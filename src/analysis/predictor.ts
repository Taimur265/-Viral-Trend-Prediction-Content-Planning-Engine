import { prisma } from '../lib/prisma';
import { ProcessedTrend, VelocityHistory } from '@prisma/client';
import { logger } from '../utils/logger';

interface TrendPrediction {
  trendId: string;
  predictedPeakDate: Date;
  predictedEndDate: Date;
  confidenceScore: number;
  optimalContentWindow: {
    start: Date;
    end: Date;
  };
  trajectory: 'accelerating' | 'stable' | 'decelerating';
}

export class TrendPredictor {
  async predictTrend(trendId: string): Promise<TrendPrediction | null> {
    const trend = await prisma.processedTrend.findUnique({
      where: { id: trendId },
      include: {
        velocityHistory: {
          orderBy: { recordedAt: 'asc' },
          take: 100,
        },
      },
    });

    if (!trend) {
      logger.warn(`Trend not found: ${trendId}`);
      return null;
    }

    const trajectory = this.analyzeTrajectory(trend.velocityHistory);
    const peakPrediction = this.predictPeak(trend, trajectory);
    const endPrediction = this.predictEnd(trend, trajectory);
    const optimalWindow = this.calculateOptimalWindow(peakPrediction, trajectory);
    const confidence = this.calculateConfidence(trend, trajectory);

    return {
      trendId,
      predictedPeakDate: peakPrediction,
      predictedEndDate: endPrediction,
      confidenceScore: confidence,
      optimalContentWindow: optimalWindow,
      trajectory,
    };
  }

  async updateAllPredictions(): Promise<void> {
    const activeTrends = await prisma.processedTrend.findMany({
      where: {
        status: {
          in: ['EMERGING', 'RISING', 'PEAKING'],
        },
      },
      select: { id: true },
    });

    logger.info(`Updating predictions for ${activeTrends.length} trends`);

    for (const trend of activeTrends) {
      try {
        const prediction = await this.predictTrend(trend.id);

        if (prediction) {
          await prisma.processedTrend.update({
            where: { id: trend.id },
            data: {
              predictedPeakDate: prediction.predictedPeakDate,
              predictedEndDate: prediction.predictedEndDate,
            },
          });
        }
      } catch (error) {
        logger.error(`Failed to update prediction for ${trend.id}`, { error });
      }
    }
  }

  private analyzeTrajectory(
    history: VelocityHistory[]
  ): 'accelerating' | 'stable' | 'decelerating' {
    if (history.length < 3) {
      return 'stable';
    }

    const recent = history.slice(-5);
    const velocities = recent.map(h => h.velocityScore);

    // Calculate trend line slope
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    const n = velocities.length;

    velocities.forEach((y, i) => {
      sumX += i;
      sumY += y;
      sumXY += i * y;
      sumX2 += i * i;
    });

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

    if (slope > 2) {
      return 'accelerating';
    } else if (slope < -2) {
      return 'decelerating';
    } else {
      return 'stable';
    }
  }

  private predictPeak(
    trend: ProcessedTrend,
    trajectory: 'accelerating' | 'stable' | 'decelerating'
  ): Date {
    const now = new Date();
    let hoursUntilPeak: number;

    switch (trajectory) {
      case 'accelerating':
        // Peak in 12-48 hours based on current velocity
        hoursUntilPeak = 48 - (trend.velocityScore / 100) * 36;
        break;
      case 'stable':
        // Peak in 24-72 hours
        hoursUntilPeak = 72 - (trend.velocityScore / 100) * 48;
        break;
      case 'decelerating':
        // Already near or past peak
        hoursUntilPeak = Math.max(0, 12 - (100 - trend.velocityScore) / 10);
        break;
    }

    // Adjust for saturation - high saturation means sooner peak
    hoursUntilPeak = hoursUntilPeak * (1 - trend.saturationLevel / 200);

    const peakDate = new Date(now.getTime() + hoursUntilPeak * 60 * 60 * 1000);
    return peakDate;
  }

  private predictEnd(
    trend: ProcessedTrend,
    trajectory: 'accelerating' | 'stable' | 'decelerating'
  ): Date {
    const now = new Date();
    let hoursUntilEnd: number;

    // Base on longevity score
    const baseDuration = (trend.longevityScore / 100) * 168; // Up to 1 week

    switch (trajectory) {
      case 'accelerating':
        hoursUntilEnd = baseDuration * 1.2;
        break;
      case 'stable':
        hoursUntilEnd = baseDuration;
        break;
      case 'decelerating':
        hoursUntilEnd = baseDuration * 0.5;
        break;
    }

    const endDate = new Date(now.getTime() + hoursUntilEnd * 60 * 60 * 1000);
    return endDate;
  }

  private calculateOptimalWindow(
    peakDate: Date,
    trajectory: 'accelerating' | 'stable' | 'decelerating'
  ): { start: Date; end: Date } {
    const now = new Date();
    const peakTime = peakDate.getTime();
    const nowTime = now.getTime();

    let windowStart: Date;
    let windowEnd: Date;

    switch (trajectory) {
      case 'accelerating':
        // Start ASAP, end before peak
        windowStart = new Date(nowTime + 2 * 60 * 60 * 1000); // 2 hours from now
        windowEnd = new Date(peakTime - 6 * 60 * 60 * 1000); // 6 hours before peak
        break;
      case 'stable':
        // Window around peak
        windowStart = new Date(peakTime - 24 * 60 * 60 * 1000); // 24h before peak
        windowEnd = new Date(peakTime + 12 * 60 * 60 * 1000); // 12h after peak
        break;
      case 'decelerating':
        // Act immediately
        windowStart = now;
        windowEnd = new Date(peakTime);
        break;
    }

    // Ensure window starts in the future
    if (windowStart < now) {
      windowStart = new Date(nowTime + 60 * 60 * 1000); // 1 hour from now
    }

    return { start: windowStart, end: windowEnd };
  }

  private calculateConfidence(
    trend: ProcessedTrend,
    trajectory: 'accelerating' | 'stable' | 'decelerating'
  ): number {
    let confidence = 50; // Base confidence

    // More data = higher confidence
    // This would check velocity history length in practice

    // Stable trajectory = higher confidence
    if (trajectory === 'stable') {
      confidence += 20;
    }

    // High engagement = more predictable
    if (trend.totalEngagement > 100000) {
      confidence += 15;
    }

    // High saturation = easier to predict (less variance)
    confidence += trend.saturationLevel * 0.1;

    return Math.min(95, Math.max(20, confidence));
  }

  async findSimilarPastTrends(trendId: string): Promise<ProcessedTrend[]> {
    const trend = await prisma.processedTrend.findUnique({
      where: { id: trendId },
    });

    if (!trend) {
      return [];
    }

    // Find trends with similar characteristics
    const similarTrends = await prisma.processedTrend.findMany({
      where: {
        id: { not: trendId },
        status: 'DEAD',
        nicheTags: {
          hasSome: trend.nicheTags,
        },
        primaryPlatform: trend.primaryPlatform,
      },
      orderBy: {
        viralityScore: 'desc',
      },
      take: 10,
    });

    return similarTrends;
  }
}
