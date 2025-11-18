import { Router } from 'express';
import authRoutes from './auth';
import trendsRoutes from './trends';
import profileRoutes from './profile';
import matchesRoutes from './matches';
import ideasRoutes from './ideas';
import alertsRoutes from './alerts';
import plansRoutes from './plans';
import analyticsRoutes from './analytics';

const router = Router();

router.use('/auth', authRoutes);
router.use('/trends', trendsRoutes);
router.use('/profile', profileRoutes);
router.use('/matches', matchesRoutes);
router.use('/ideas', ideasRoutes);
router.use('/alerts', alertsRoutes);
router.use('/plans', plansRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
