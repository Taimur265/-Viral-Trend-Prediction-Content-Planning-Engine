import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

const alertRuleSchema = z.object({
  name: z.string(),
  minViralityScore: z.number().default(70),
  minRelevanceScore: z.number().default(60),
  nicheTags: z.array(z.string()).default([]),
  platforms: z.array(z.string()).default([]),
  trendStatuses: z.array(z.string()).default([]),
  deliveryChannels: z.array(z.string()),
  maxAlertsPerDay: z.number().default(10),
  isActive: z.boolean().default(true),
});

// List alert rules
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const rules = await prisma.alertRule.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ rules });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch alert rules' });
  }
});

// Get alert rule by ID
router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const rule = await prisma.alertRule.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (!rule) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }

    res.json({ rule });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch alert rule' });
  }
});

// Create alert rule
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const data = alertRuleSchema.parse(req.body);

    const rule = await prisma.alertRule.create({
      data: {
        userId: req.userId!,
        ...data,
        platforms: data.platforms as string[],
        trendStatuses: data.trendStatuses as string[],
        deliveryChannels: data.deliveryChannels as string[],
      },
    });

    res.status(201).json({ rule });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.errors });
      return;
    }
    res.status(500).json({ error: 'Failed to create alert rule' });
  }
});

// Update alert rule
router.put('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const data = alertRuleSchema.partial().parse(req.body);

    const rule = await prisma.alertRule.updateMany({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
      data: {
        ...data,
        platforms: data.platforms as string[] | undefined,
        trendStatuses: data.trendStatuses as string[] | undefined,
        deliveryChannels: data.deliveryChannels as string[] | undefined,
      },
    });

    if (rule.count === 0) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }

    const updated = await prisma.alertRule.findUnique({
      where: { id: req.params.id },
    });

    res.json({ rule: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update alert rule' });
  }
});

// Delete alert rule
router.delete('/:id', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const result = await prisma.alertRule.deleteMany({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (result.count === 0) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }

    res.json({ message: 'Alert rule deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete alert rule' });
  }
});

// Toggle alert rule
router.patch('/:id/toggle', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const rule = await prisma.alertRule.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId,
      },
    });

    if (!rule) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }

    const updated = await prisma.alertRule.update({
      where: { id: req.params.id },
      data: { isActive: !rule.isActive },
    });

    res.json({ rule: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle alert rule' });
  }
});

// Get alert history (notifications)
router.get('/history/list', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { limit = '50' } = req.query;

    const notifications = await prisma.notification.findMany({
      where: {
        userId: req.userId,
        type: 'TREND_ALERT',
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    res.json({ notifications });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch alert history' });
  }
});

export default router;
