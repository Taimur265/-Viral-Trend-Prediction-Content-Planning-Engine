import { Router, Response } from 'express';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { TrendMatcher } from '../../matching/trendMatcher';

const router = Router();
const matcher = new TrendMatcher();

// Get personalized matches
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });

    if (!profile) {
      res.status(404).json({ error: 'Profile not found. Please create a profile first.' });
      return;
    }

    const { limit = '20', minScore = '40' } = req.query;

    const matches = await prisma.trendMatch.findMany({
      where: {
        profileId: profile.id,
        opportunityScore: { gte: parseFloat(minScore as string) },
      },
      include: {
        trend: true,
      },
      orderBy: {
        opportunityScore: 'desc',
      },
      take: parseInt(limit as string),
    });

    res.json({ matches });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
});

// Get daily digest
router.get('/digest', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });

    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const matches = await prisma.trendMatch.findMany({
      where: {
        profileId: profile.id,
        opportunityScore: { gte: 60 },
      },
      include: {
        trend: true,
      },
      orderBy: {
        opportunityScore: 'desc',
      },
      take: 10,
    });

    const summary = {
      totalMatches: matches.length,
      avgOpportunityScore:
        matches.reduce((sum, m) => sum + m.opportunityScore, 0) / matches.length || 0,
      urgentCount: matches.filter(
        m => m.urgencyLevel === 'CRITICAL' || m.urgencyLevel === 'HIGH'
      ).length,
    };

    res.json({ matches, summary });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch digest' });
  }
});

// Refresh matches
router.post('/refresh', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });

    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const matchResults = await matcher.matchTrendsForProfile(profile.id);

    // Save matches
    for (const match of matchResults) {
      await prisma.trendMatch.upsert({
        where: {
          profileId_trendId: {
            profileId: match.profileId,
            trendId: match.trendId,
          },
        },
        create: {
          profileId: match.profileId,
          trendId: match.trendId,
          relevanceScore: match.scores.relevanceScore,
          opportunityScore: match.scores.opportunityScore,
          timingScore: match.scores.timingScore,
          competitionScore: match.scores.competitionScore,
          recommendedAction: match.recommendedAction,
          urgencyLevel: match.urgencyLevel,
          optimalPublishDate: match.optimalPublishDate,
          reasoning: match.reasoning,
        },
        update: {
          relevanceScore: match.scores.relevanceScore,
          opportunityScore: match.scores.opportunityScore,
          timingScore: match.scores.timingScore,
          competitionScore: match.scores.competitionScore,
          recommendedAction: match.recommendedAction,
          urgencyLevel: match.urgencyLevel,
          optimalPublishDate: match.optimalPublishDate,
          reasoning: match.reasoning,
        },
      });
    }

    res.json({ message: 'Matches refreshed', count: matchResults.length });
  } catch (error) {
    res.status(500).json({ error: 'Failed to refresh matches' });
  }
});

// Dismiss trend
router.post('/:matchId/dismiss', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { reason } = req.body;

    const match = await prisma.trendMatch.update({
      where: { id: req.params.matchId },
      data: {
        userAction: 'DISMISSED',
        userActionAt: new Date(),
      },
    });

    // Record dismissal
    await prisma.trendDismissal.create({
      data: {
        userId: req.userId!,
        trendId: match.trendId,
        reason,
      },
    });

    res.json({ message: 'Trend dismissed' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to dismiss trend' });
  }
});

// Save trend
router.post('/:matchId/save', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.trendMatch.update({
      where: { id: req.params.matchId },
      data: {
        userAction: 'SAVED',
        userActionAt: new Date(),
      },
    });

    res.json({ message: 'Trend saved' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save trend' });
  }
});

export default router;
