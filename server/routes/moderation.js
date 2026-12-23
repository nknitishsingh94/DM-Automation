import express from 'express';
import verifyToken from '../middleware/auth.js';
import Message from '../models/Message.js';
import Flow from '../models/Flow.js';
import Campaign from '../models/Campaign.js';
import { getSharedUserIdsSync } from '../index.js';
import { evaluateCommentModeration, isModerationFlow, isModerationCampaign } from '../utils/commentModeration.js';
import { hideComment, deleteComment } from '../utils/metaApi.js';

const router = express.Router();

/**
 * POST /api/moderation/test
 * Live test a sample comment against the AI + Keyword sentiment & spam filter
 */
router.post('/test', verifyToken, async (req, res) => {
  try {
    const { text, config = {} } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Sample comment text is required.' });
    }
    const result = await evaluateCommentModeration(text, config);
    res.json({ success: true, result });
  } catch (err) {
    console.error('❌ Moderation Test Error:', err.message);
    res.status(500).json({ error: err.message || 'Moderation evaluation failed' });
  }
});

/**
 * GET /api/moderation/logs
 * Returns moderated/hidden comment audit logs & summary metrics
 */
router.get('/logs', verifyToken, async (req, res) => {
  try {
    const sharedUserIds = getSharedUserIdsSync(req.user.userId, req.workspaceId);
    const msgQuery = { userId: { $in: sharedUserIds }, type: 'moderated' };
    if (req.workspaceId) msgQuery.workspaceId = req.workspaceId;

    const flowQuery = { userId: { $in: sharedUserIds }, status: 'Active' };
    if (req.workspaceId) flowQuery.workspaceId = req.workspaceId;

    const campQuery = { userId: { $in: sharedUserIds }, status: 'Active' };
    if (req.workspaceId) campQuery.workspaceId = req.workspaceId;

    const [rawLogs, activeFlows, activeCampaigns] = await Promise.all([
      Message.find(msgQuery).sort({ timestamp: -1 }).limit(100),
      Flow.find(flowQuery),
      Campaign.find(campQuery)
    ]);

    const activeRulesCount =
      (activeFlows || []).filter(isModerationFlow).length +
      (activeCampaigns || []).filter(isModerationCampaign).length;

    const logs = (rawLogs || []).map((row) => ({
      id: row.id || row._id,
      _id: row._id || row.id,
      chatId: row.chatId,
      sender: row.moderation?.senderName || row.sender || row.chatId,
      text: row.text,
      platform: row.platform || 'instagram',
      isAI: Boolean(row.isAI),
      timestamp: row.timestamp,
      commentId: row.moderation?.commentId || row.linkUrl || '',
      mediaId: row.moderation?.mediaId || '',
      category: row.moderation?.category || 'negative',
      severity: row.moderation?.severity || 'medium',
      sentiment: row.moderation?.sentiment || 'negative',
      reason: row.moderation?.reason || 'Flagged by AI sentiment filter',
      confidence: row.moderation?.confidence ?? 0.85,
      method: row.moderation?.method || (row.isAI ? 'ai' : 'heuristic'),
      action: row.moderation?.action || 'hide',
      status: row.moderation?.status || 'hidden',
      simulated: Boolean(row.moderation?.simulated),
      ruleName: row.moderation?.ruleName || 'Hide Negative / Spam Comments',
      ruleType: row.moderation?.ruleType || 'flow',
      unhiddenAt: row.moderation?.unhiddenAt || null
    }));

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const stats = logs.reduce(
      (acc, item) => {
        if (item.status === 'hidden' || item.status === 'deleted') acc.totalBlocked += 1;
        if (item.category === 'toxic') acc.toxicCount += 1;
        else if (item.category === 'spam' || item.category === 'links') acc.spamCount += 1;
        else acc.negativeCount += 1;
        if (item.timestamp && new Date(item.timestamp) >= startOfToday) acc.todayCount += 1;
        return acc;
      },
      { totalBlocked: 0, toxicCount: 0, negativeCount: 0, spamCount: 0, todayCount: 0, activeRulesCount }
    );

    res.json({ logs, stats });
  } catch (err) {
    console.error('❌ Fetch Moderation Logs Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/moderation/logs/:id/unhide
 * Unhides a previously hidden comment on Instagram / Facebook / Threads
 */
router.post('/logs/:id/unhide', verifyToken, async (req, res) => {
  try {
    const sharedUserIds = getSharedUserIdsSync(req.user.userId, req.workspaceId);
    const logQuery = { _id: req.params.id, userId: { $in: sharedUserIds }, type: 'moderated' };
    if (req.workspaceId) logQuery.workspaceId = req.workspaceId;

    const existing = await Message.findOne(logQuery);
    if (!existing) {
      return res.status(404).json({ error: 'Moderation log not found' });
    }

    const commentId = existing.moderation?.commentId || existing.linkUrl;
    const platform = existing.platform || 'instagram';
    const metaOutcome = commentId
      ? await hideComment(platform, commentId, false, existing.userId || req.user.userId)
      : { success: true, simulated: true };

    if (!metaOutcome.success) {
      return res.status(400).json({ error: metaOutcome.error || 'Failed to unhide comment on Meta' });
    }

    const nextMeta = {
      ...(existing.moderation || {}),
      status: 'unhidden',
      unhiddenAt: new Date().toISOString()
    };

    const updated = await Message.findByIdAndUpdate(
      existing.id || existing._id,
      { moderation: nextMeta },
      { new: true }
    );

    res.json({ success: true, log: updated, simulated: Boolean(metaOutcome.simulated) });
  } catch (err) {
    console.error('❌ Unhide Comment Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * DELETE /api/moderation/logs/:id
 * Deletes log entry (and optionally deletes comment on Meta if ?deleteOnMeta=true)
 */
router.delete('/logs/:id', verifyToken, async (req, res) => {
  try {
    const sharedUserIds = getSharedUserIdsSync(req.user.userId, req.workspaceId);
    const logQuery = { _id: req.params.id, userId: { $in: sharedUserIds }, type: 'moderated' };
    if (req.workspaceId) logQuery.workspaceId = req.workspaceId;

    const existing = await Message.findOne(logQuery);
    if (!existing) {
      return res.status(404).json({ error: 'Moderation log not found' });
    }

    if (req.query.deleteOnMeta === 'true') {
      const commentId = existing.moderation?.commentId || existing.linkUrl;
      if (commentId) {
        await deleteComment(existing.platform || 'instagram', commentId, existing.userId || req.user.userId);
      }
    }

    await Message.findByIdAndDelete(existing.id || existing._id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
