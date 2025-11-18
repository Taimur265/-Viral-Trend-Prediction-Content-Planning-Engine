import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

const profileSchema = z.object({
  primaryPlatform: z.enum([
    'YOUTUBE',
    'TIKTOK',
    'INSTAGRAM',
    'TWITTER',
    'TWITCH',
    'FACEBOOK',
    'LINKEDIN',
    'MULTI_PLATFORM',
  ]),
  channelUrl: z.string().url().optional(),
  channelName: z.string().optional(),
  subscriberCount: z.number().optional(),
  primaryNiches: z.array(z.string()),
  secondaryNiches: z.array(z.string()).optional(),
  contentFormats: z.array(z.string()),
  audienceAgeRange: z.string().optional(),
  audienceGender: z.string().optional(),
  audienceRegions: z.array(z.string()).optional(),
  productionLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'PREMIUM']).optional(),
  hasVideoEditor: z.boolean().optional(),
  hasThumbnailDesigner: z.boolean().optional(),
  averageProductionDays: z.number().optional(),
  blacklistedTopics: z.array(z.string()).optional(),
  preferredTrendAge: z.number().optional(),
  minimumViralityScore: z.number().optional(),
});

// Get profile
router.get('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.creatorProfile.findUnique({
      where: { userId: req.userId },
    });

    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    res.json({ profile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Create/update profile
router.post('/', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const data = profileSchema.parse(req.body);

    const profile = await prisma.creatorProfile.upsert({
      where: { userId: req.userId },
      create: {
        userId: req.userId!,
        ...data,
        secondaryNiches: data.secondaryNiches || [],
        audienceRegions: data.audienceRegions || [],
        blacklistedTopics: data.blacklistedTopics || [],
        contentFormats: data.contentFormats as string[],
      },
      update: {
        ...data,
        contentFormats: data.contentFormats as string[],
      },
    });

    res.json({ profile });
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: error.errors });
      return;
    }
    res.status(500).json({ error: 'Failed to save profile' });
  }
});

// Update blacklist
router.patch('/blacklist', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { topics } = z
      .object({ topics: z.array(z.string()) })
      .parse(req.body);

    const profile = await prisma.creatorProfile.update({
      where: { userId: req.userId },
      data: { blacklistedTopics: topics },
    });

    res.json({ profile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update blacklist' });
  }
});

// Update preferences
router.patch('/preferences', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      preferredTrendAge: z.number().optional(),
      minimumViralityScore: z.number().optional(),
    });

    const data = schema.parse(req.body);

    const profile = await prisma.creatorProfile.update({
      where: { userId: req.userId },
      data,
    });

    res.json({ profile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update preferences' });
  }
});

export default router;
