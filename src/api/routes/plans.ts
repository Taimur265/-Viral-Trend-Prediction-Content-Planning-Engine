import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

// Get content calendar
router.get('/calendar', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { start, end } = req.query;

    const where: Record<string, unknown> = {
      userId: req.userId,
    };

    if (start || end) {
      where.plannedPublishDate = {};
      if (start) {
        (where.plannedPublishDate as Record<string, Date>).gte = new Date(start as string);
      }
      if (end) {
        (where.plannedPublishDate as Record<string, Date>).lte = new Date(end as string);
      }
    }

    const plans = await prisma.contentPlan.findMany({
      where,
      include: {
        trend: true,
        idea: true,
        performance: true,
      },
      orderBy: { plannedPublishDate: 'asc' },
    });

    res.json({ plans });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch calendar' });
  }
});

// Get all plans
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { status, limit = '50' } = req.query;

    const plans = await prisma.contentPlan.findMany({
      where: {
        userId: req.userId,
        ...(status ? { status: status as string } : {}),
      },
      include: {
        trend: true,
        idea: true,
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    res.json({ plans });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
});

// Get plan by ID
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const plan = await prisma.contentPlan.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
      include: {
        trend: true,
        idea: true,
        performance: true,
      },
    });

    if (!plan) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }

    res.json({ plan });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch plan' });
  }
});

// Create plan
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      trendId: z.string().optional(),
      ideaId: z.string().optional(),
      title: z.string(),
      description: z.string().optional(),
      plannedPublishDate: z.string().datetime().optional(),
      deadline: z.string().datetime().optional(),
      priority: z.number().default(0),
      assignedMembers: z.array(z.string()).default([]),
    });

    const data = schema.parse(req.body);

    const plan = await prisma.contentPlan.create({
      data: {
        userId: req.userId!,
        ...data,
        plannedPublishDate: data.plannedPublishDate
          ? new Date(data.plannedPublishDate)
          : undefined,
        deadline: data.deadline ? new Date(data.deadline) : undefined,
      },
    });

    res.status(201).json({ plan });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.errors });
      return;
    }
    res.status(500).json({ error: 'Failed to create plan' });
  }
});

// Update plan
router.put('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      title: z.string().optional(),
      description: z.string().optional(),
      plannedPublishDate: z.string().datetime().optional(),
      deadline: z.string().datetime().optional(),
      status: z.string().optional(),
      priority: z.number().optional(),
      assignedMembers: z.array(z.string()).optional(),
      scriptStatus: z.string().optional(),
      filmingStatus: z.string().optional(),
      editingStatus: z.string().optional(),
      thumbnailStatus: z.string().optional(),
      notes: z.string().optional(),
    });

    const data = schema.parse(req.body);

    const plan = await prisma.contentPlan.updateMany({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
      data: {
        ...data,
        plannedPublishDate: data.plannedPublishDate
          ? new Date(data.plannedPublishDate)
          : undefined,
        deadline: data.deadline ? new Date(data.deadline) : undefined,
      },
    });

    if (plan.count === 0) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }

    const updated = await prisma.contentPlan.findUnique({
      where: { id: req.params.id },
    });

    res.json({ plan: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update plan' });
  }
});

// Delete plan
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const result = await prisma.contentPlan.deleteMany({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (result.count === 0) {
      res.status(404).json({ error: 'Plan not found' });
      return;
    }

    res.json({ message: 'Plan deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete plan' });
  }
});

// Record performance
router.post('/:id/performance', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      publishedUrl: z.string().url(),
      actualViews: z.number().optional(),
      viewsFirst24h: z.number().optional(),
      viewsFirst48h: z.number().optional(),
      viewsFirst7d: z.number().optional(),
      likesCount: z.number().optional(),
      commentsCount: z.number().optional(),
      sharesCount: z.number().optional(),
      learnings: z.string().optional(),
    });

    const data = schema.parse(req.body);

    // Update plan as published
    await prisma.contentPlan.update({
      where: { id: req.params.id },
      data: {
        status: 'PUBLISHED',
        actualPublishDate: new Date(),
        publishedUrl: data.publishedUrl,
      },
    });

    // Create performance record
    const performance = await prisma.contentPerformance.create({
      data: {
        contentPlanId: req.params.id,
        actualViews: data.actualViews,
        viewsFirst24h: data.viewsFirst24h,
        viewsFirst48h: data.viewsFirst48h,
        viewsFirst7d: data.viewsFirst7d,
        likesCount: data.likesCount,
        commentsCount: data.commentsCount,
        sharesCount: data.sharesCount,
        learnings: data.learnings,
      },
    });

    res.json({ performance });
  } catch (error) {
    res.status(500).json({ error: 'Failed to record performance' });
  }
});

export default router;
