import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { TrendPredictor } from '../../analysis/predictor';

const router = Router();
const predictor = new TrendPredictor();

// Get trending now
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const {
      platform,
      status,
      niche,
      minScore,
      limit = '50',
      offset = '0',
    } = req.query;

    const trends = await prisma.processedTrend.findMany({
      where: {
        ...(platform ? { primaryPlatform: platform as string } : {}),
        ...(status ? { status: status as string } : {}),
        ...(niche ? { nicheTags: { has: niche as string } } : {}),
        ...(minScore
          ? { viralityScore: { gte: parseFloat(minScore as string) } }
          : {}),
      },
      orderBy: {
        viralityScore: 'desc',
      },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
    });

    const total = await prisma.processedTrend.count({
      where: {
        ...(platform ? { primaryPlatform: platform as string } : {}),
        ...(status ? { status: status as string } : {}),
        ...(niche ? { nicheTags: { has: niche as string } } : {}),
        ...(minScore
          ? { viralityScore: { gte: parseFloat(minScore as string) } }
          : {}),
      },
    });

    res.json({ trends, total });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

// Get emerging trends
router.get('/emerging', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const trends = await prisma.processedTrend.findMany({
      where: {
        status: 'EMERGING',
        lifecycle: { in: ['EARLY', 'GROWING'] },
      },
      orderBy: {
        velocityScore: 'desc',
      },
      take: 20,
    });

    res.json({ trends });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch emerging trends' });
  }
});

// Get trend by ID
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const trend = await prisma.processedTrend.findUnique({
      where: { id: req.params.id },
      include: {
        velocityHistory: {
          orderBy: { recordedAt: 'desc' },
          take: 100,
        },
        generatedIdeas: {
          take: 10,
        },
      },
    });

    if (!trend) {
      res.status(404).json({ error: 'Trend not found' });
      return;
    }

    // Get prediction
    const prediction = await predictor.predictTrend(trend.id);

    res.json({ trend, prediction });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch trend' });
  }
});

// Get trend trajectory forecast
router.get('/:id/forecast', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const prediction = await predictor.predictTrend(req.params.id);

    if (!prediction) {
      res.status(404).json({ error: 'Trend not found' });
      return;
    }

    res.json({ prediction });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate forecast' });
  }
});

// Get similar past trends
router.get('/:id/similar', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const similarTrends = await predictor.findSimilarPastTrends(req.params.id);

    res.json({ trends: similarTrends });
  } catch (error) {
    res.status(500).json({ error: 'Failed to find similar trends' });
  }
});

// Search trends
router.get('/search/:query', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { query } = req.params;

    const trends = await prisma.processedTrend.findMany({
      where: {
        OR: [
          { normalizedName: { contains: query.toLowerCase() } },
          { displayName: { contains: query, mode: 'insensitive' } },
          { nicheTags: { has: query.toLowerCase() } },
        ],
      },
      orderBy: {
        viralityScore: 'desc',
      },
      take: 20,
    });

    res.json({ trends });
  } catch (error) {
    res.status(500).json({ error: 'Search failed' });
  }
});

export default router;
