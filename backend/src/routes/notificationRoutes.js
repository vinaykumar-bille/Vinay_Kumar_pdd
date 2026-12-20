import express from 'express';
import dbStore from '../models/store.js';
import { verifyAuth } from '../middleware/auth.js';

const router = express.Router();

// Protect all notification routes and enforce ownership
router.use(verifyAuth);

router.get('/:userId', async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN' && req.params.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You can only view your own notifications.' });
    }
    const list = await dbStore.getNotifications(req.params.userId);
    res.json(list);
  } catch {
    res.status(500).json({ error: 'Unable to retrieve notifications.' });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    const userNotifs = await dbStore.getNotifications(req.user.id);
    const ownsNotification = userNotifs.some((n) => n.id === req.params.id);
    if (req.user.role !== 'ADMIN' && !ownsNotification) {
      return res.status(403).json({ error: 'Access denied: You cannot modify another user\'s notification.' });
    }
    const notif = await dbStore.markNotificationRead(req.params.id);
    res.json(notif);
  } catch {
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

router.patch('/read-all/:userId', async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN' && req.params.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You can only update your own notifications.' });
    }
    const result = await dbStore.markAllNotificationsRead(req.params.userId);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

router.put('/:userId/read', async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN' && req.params.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You can only update your own notifications.' });
    }
    const result = await dbStore.markAllNotificationsRead(req.params.userId);
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

export default router;
