import { Router, Response } from 'express';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

// Get trend hit/miss report
router.get('/hit-miss', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const performances = await prisma.contentPerformance.findMany({
      where: {
        contentPlan: {
          userId: req.userId,
        },
      },
      include: {
        contentPlan: {
          include: {
            trend: true,
          },
        },
      },
      orderBy: { recordedAt: 'desc' },
    });

    const report = performances.map(p => ({
      contentTitle: p.contentPlan.title,
      trendName: p.contentPlan.trend?.displayName,
      predictedViews: p.predictedViews,
      actualViews: p.actualViews,
      accuracy: p.predictedViews && p.actualViews
        ? ((1 - Math.abs(p.actualViews - p.predictedViews) / p.predictedViews) * 100).toFixed(1)
        : null,
      timingRating: p.timingRating,
      performanceRating: p.performanceRating,
      learnings: p.learnings,
    }));

    const summary = {
      totalContent: performances.length,
      exceeded: performances.filter(p => p.performanceRating === 'EXCEEDED').length,
      met: performances.filter(p => p.performanceRating === 'MET').length,
      below: performances.filter(p => p.performanceRating === 'BELOW').length,
      missed: performances.filter(p => p.performanceRating === 'MISSED').length,
    };

    res.json({ report, summary });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// Get timing analysis
router.get('/timing', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const performances = await prisma.contentPerformance.findMany({
      where: {
        contentPlan: {
          userId: req.userId,
        },
        hoursFromTrendPeak: { not: null },
      },
      include: {
        contentPlan: {
          include: {
            trend: true,
          },
        },
      },
    });

    const timingData = performances.map(p => ({
      contentTitle: p.contentPlan.title,
      hoursFromPeak: p.hoursFromTrendPeak,
      timingRating: p.timingRating,
      actualViews: p.actualViews,
    }));

    const avgTiming =
      performances.reduce((sum, p) => sum + (p.hoursFromTrendPeak || 0), 0) /
        performances.length || 0;

    const timingDistribution = {
      tooEarly: performances.filter(p => p.timingRating === 'TOO_EARLY').length,
      early: performances.filter(p => p.timingRating === 'EARLY').length,
      perfect: performances.filter(p => p.timingRating === 'PERFECT').length,
      late: performances.filter(p => p.timingRating === 'LATE').length,
      tooLate: performances.filter(p => p.timingRating === 'TOO_LATE').length,
    };

    res.json({
      timingData,
      avgHoursFromPeak: avgTiming,
      distribution: timingDistribution,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to analyze timing' });
  }
});

// Get performance comparisons
router.get('/compare', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const trendContent = await prisma.contentPlan.findMany({
      where: {
        userId: req.userId,
        trendId: { not: null },
        status: 'PUBLISHED',
      },
      include: {
        performance: true,
      },
    });

    const nonTrendContent = await prisma.contentPlan.findMany({
      where: {
        userId: req.userId,
        trendId: null,
        status: 'PUBLISHED',
      },
      include: {
        performance: true,
      },
    });

    const trendAvgViews =
      trendContent.reduce(
        (sum, c) => sum + (c.performance?.actualViews || 0),
        0
      ) / trendContent.length || 0;

    const nonTrendAvgViews =
      nonTrendContent.reduce(
        (sum, c) => sum + (c.performance?.actualViews || 0),
        0
      ) / nonTrendContent.length || 0;

    res.json({
      trendBased: {
        count: trendContent.length,
        avgViews: trendAvgViews,
      },
      nonTrendBased: {
        count: nonTrendContent.length,
        avgViews: nonTrendAvgViews,
      },
      improvement:
        nonTrendAvgViews > 0
          ? (((trendAvgViews - nonTrendAvgViews) / nonTrendAvgViews) * 100).toFixed(1)
          : null,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to compare performance' });
  }
});

// Get dashboard stats
router.get('/dashboard', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });

    const [
      activeTrends,
      urgentMatches,
      pendingPlans,
      recentNotifications,
    ] = await Promise.all([
      prisma.processedTrend.count({
        where: { status: { in: ['EMERGING', 'RISING', 'PEAKING'] } },
      }),
      profile
        ? prisma.trendMatch.count({
            where: {
              profileId: profile.id,
              urgencyLevel: { in: ['CRITICAL', 'HIGH'] },
              userAction: null,
            },
          })
        : 0,
      prisma.contentPlan.count({
        where: {
          userId: req.userId,
          status: { in: ['IDEA', 'PLANNED', 'IN_PRODUCTION'] },
        },
      }),
      prisma.notification.count({
        where: {
          userId: req.userId,
          isRead: false,
        },
      }),
    ]);

    res.json({
      stats: {
        activeTrends,
        urgentMatches,
        pendingPlans,
        unreadNotifications: recentNotifications,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

// Export trend history
router.get('/export', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { startDate, endDate, format = 'json' } = req.query;

    const trends = await prisma.processedTrend.findMany({
      where: {
        createdAt: {
          gte: startDate ? new Date(startDate as string) : undefined,
          lte: endDate ? new Date(endDate as string) : undefined,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (format === 'csv') {
      const csv = [
        'ID,Name,Platform,Virality,Status,Created',
        ...trends.map(
          t =>
            `${t.id},${t.displayName},${t.primaryPlatform},${t.viralityScore},${t.status},${t.createdAt.toISOString()}`
        ),
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=trends.csv');
      res.send(csv);
    } else {
      res.json({ trends });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to export data' });
  }
});

export default router;
