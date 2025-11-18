import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { IdeaGenerator } from '../../ideas/generator';

const router = Router();
const generator = new IdeaGenerator();

// Generate ideas for a trend
router.post('/generate/:trendId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { count = 5 } = req.body;

    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });

    const ideaIds = await generator.generateIdeasForTrend(
      req.params.trendId,
      profile?.id,
      count
    );

    const ideas = await prisma.generatedIdea.findMany({
      where: { id: { in: ideaIds } },
    });

    res.json({ ideas });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate ideas' });
  }
});

// Get ideas for a trend
router.get('/trend/:trendId', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const ideas = await prisma.generatedIdea.findMany({
      where: { trendId: req.params.trendId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ ideas });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch ideas' });
  }
});

// Get idea by ID
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const idea = await prisma.generatedIdea.findUnique({
      where: { id: req.params.id },
      include: {
        trend: true,
      },
    });

    if (!idea) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }

    res.json({ idea });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch idea' });
  }
});

// Save idea
router.post('/:id/save', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { notes } = req.body;

    const savedIdea = await prisma.savedIdea.create({
      data: {
        userId: req.userId!,
        ideaId: req.params.id,
        notes,
      },
    });

    res.json({ savedIdea });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save idea' });
  }
});

// Get saved ideas
router.get('/saved/list', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const savedIdeas = await prisma.savedIdea.findMany({
      where: { userId: req.userId },
      include: {
        idea: {
          include: {
            trend: true,
          },
        },
      },
      orderBy: { savedAt: 'desc' },
    });

    res.json({ savedIdeas });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch saved ideas' });
  }
});

// Remove saved idea
router.delete('/saved/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.savedIdea.delete({
      where: { id: req.params.id },
    });

    res.json({ message: 'Idea removed from saved' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove saved idea' });
  }
});

// Convert idea to content plan
router.post('/:id/plan', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      plannedPublishDate: z.string().datetime().optional(),
      deadline: z.string().datetime().optional(),
    });

    const data = schema.parse(req.body);

    const idea = await prisma.generatedIdea.findUnique({
      where: { id: req.params.id },
    });

    if (!idea) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }

    const contentPlan = await prisma.contentPlan.create({
      data: {
        userId: req.userId!,
        trendId: idea.trendId,
        ideaId: idea.id,
        title: idea.title,
        description: idea.description,
        plannedPublishDate: data.plannedPublishDate
          ? new Date(data.plannedPublishDate)
          : undefined,
        deadline: data.deadline ? new Date(data.deadline) : undefined,
        status: 'PLANNED',
      },
    });

    res.json({ contentPlan });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create content plan' });
  }
});

export default router;
