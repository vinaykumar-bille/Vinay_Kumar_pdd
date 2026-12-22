import express from 'express';
import dbStore from '../models/store.js';
import { verifyAuth } from '../middleware/auth.js';

const router = express.Router();

// Protect all notification routes and enforce ownership
router.use(verifyAuth);

const isValidExpoPushToken = (token) =>
  typeof token === 'string' && /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,128}\]$/.test(token.trim());

// In-memory dev registry for Expo push tokens (never logs raw tokens)
const deviceTokenRegistry = new Map();

// Register or update current user's Expo Push Notification token
router.post('/device-token', async (req, res) => {
  try {
    const { token, platform = 'android' } = req.body || {};
    if (!isValidExpoPushToken(token)) {
      return res.status(400).json({
        error: 'Invalid Expo push token format. Expected ExponentPushToken[...].'
      });
    }
    const cleaned = token.trim();
    const userTokens = deviceTokenRegistry.get(req.user.id) || new Map();
    userTokens.set(cleaned, {
      platform: String(platform).toLowerCase() === 'ios' ? 'ios' : 'android',
      updatedAt: new Date().toISOString()
    });
    deviceTokenRegistry.set(req.user.id, userTokens);

    res.status(201).json({
      success: true,
      registered: true,
      platform: String(platform).toLowerCase() === 'ios' ? 'ios' : 'android',
      count: userTokens.size
    });
  } catch {
    res.status(500).json({ error: 'Unable to register push notification token.' });
  }
});

// Remove current user's Expo Push Notification token (e.g., on logout)
router.delete('/device-token', async (req, res) => {
  try {
    const { token } = req.body || {};
    const userTokens = deviceTokenRegistry.get(req.user.id);
    if (userTokens && token) {
      userTokens.delete(String(token).trim());
      if (userTokens.size === 0) deviceTokenRegistry.delete(req.user.id);
    } else if (userTokens && !token) {
      deviceTokenRegistry.delete(req.user.id);
    }
    res.json({ success: true, removed: true });
  } catch {
    res.status(500).json({ error: 'Unable to remove push notification token.' });
  }
});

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
    const target = await dbStore.getNotificationById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    if (req.user.role !== 'ADMIN' && target.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You cannot modify another user\'s notification.' });
    }
    const notif = await dbStore.markNotificationRead(req.params.id);
    if (req.io) {
      req.io.to(`user_${target.userId}`).emit('notification:updated', notif);
    }
    res.json(notif);
  } catch {
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const target = await dbStore.getNotificationById(req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    if (req.user.role !== 'ADMIN' && target.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You cannot delete another user\'s notification.' });
    }
    await dbStore.deleteNotification(req.params.id);
    if (req.io) {
      req.io.to(`user_${target.userId}`).emit('notification:deleted', { id: req.params.id });
    }
    res.json({ success: true, id: req.params.id });
  } catch {
    res.status(500).json({ error: 'Unable to delete notification.' });
  }
});

router.patch('/read-all/:userId', async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN' && req.params.userId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You can only update your own notifications.' });
    }
    const result = await dbStore.markAllNotificationsRead(req.params.userId);
    if (req.io) {
      req.io.to(`user_${req.params.userId}`).emit('notification:read-all', { userId: req.params.userId });
    }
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
    if (req.io) {
      req.io.to(`user_${req.params.userId}`).emit('notification:read-all', { userId: req.params.userId });
    }
    res.json(result);
  } catch {
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});

export default router;
