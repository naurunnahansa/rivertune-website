import { Router } from 'express';
import authRoutes from './auth';
import userRoutes from './user';
import codeRoutes from './code';
import canvasRoutes from './canvas';
import canvasDockerRoutes from './canvasDocker';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/user', requireAuth, userRoutes);
router.use('/code', codeRoutes);
// Use Docker-based canvas routes as primary
router.use('/canvas', canvasDockerRoutes);
// Keep legacy canvas routes for backward compatibility
router.use('/canvas-legacy', canvasRoutes);

export default router;