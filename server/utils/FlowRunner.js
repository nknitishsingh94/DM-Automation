import axios from 'axios';
import { generateAIResponse } from './aiHandler.js';
import Flow from '../models/Flow.js';
import Contact from '../models/Contact.js';
import Message from '../models/Message.js';
import Settings from '../models/Settings.js';
import { sendMessageToInstagram, checkFollowerStatus } from './metaApi.js';
import { evaluateCommentModeration, moderateAndLogComment } from './commentModeration.js';

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export const extractEmailFromText = (text = '') => {
  if (typeof text !== 'string') return null;
  const match = text.match(EMAIL_REGEX);
  return match ? match[0].toLowerCase() : null;
};

const parseJsonField = (val) => {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const isEmailCaptureNode = (node) => {
  if (!node || !node.data) return false;
  if (node.data.captureField === 'email') return true;
  return typeof node.data.waitAction === 'string' && node.data.waitAction.toLowerCase().includes('email');
};

const interpolateVariables = (text = '', vars = {}) => {
  let output = typeof text === 'string' ? text : '';
  if (vars.email) {
    output = output.replace(/\{\{\s*email\s*\}\}/gi, vars.email);
  }
  const safeName = vars.name && !/^\d+$/.test(String(vars.name).trim()) ? vars.name : 'there';
  output = output.replace(/\{\{\s*name\s*\}\}/gi, safeName);
  if (vars.couponCode) {
    output = output.replace(/\{\{\s*(?:coupon_code|promo_code|vip_code)\s*\}\}/gi, vars.couponCode);
  }
  return output;
};

const isVipCouponNode = (nodeData = {}) =>
  Boolean(
    nodeData?.enableCoupon ||
    (nodeData?.couponCode && String(nodeData.couponCode).trim()) ||
    /\{\{\s*(?:coupon_code|promo_code|vip_code)\s*\}\}/i.test(nodeData?.text || '')
  );

const resolvePrivateVipCoupon = async ({
  flow,
  nodeData,
  effectiveUserId,
  sharedUids,
  workspaceId,
  chatId,
  platform,
  senderName = '',
  accessToken = null,
}) => {
  const flowId = String(flow?.id || flow?._id || 'default');
  const rawBase = String(nodeData?.couponCode || 'VIP20').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'VIP20';
  const uniquePerUser = nodeData?.uniquePerUser !== false;
  const crmTag = String(nodeData?.crmTag || 'VIP Coupon').trim() || 'VIP Coupon';

  const contact = await findOrCreateContactRecord({
    userId: effectiveUserId,
    sharedUids,
    workspaceId,
    chatId,
    platform,
    senderName,
    accessToken,
  });

  const existingNotes = String(contact?.notes || '');
  const markerPrefix = `[VIP_COUPON:${flowId}]=`;
  const escapedPrefix = markerPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existingMatch = existingNotes.match(new RegExp(`${escapedPrefix}([A-Z0-9_-]+)`));

  const resolvedContactName = contact?.name && contact.name !== chatId ? contact.name : '';
  if (existingMatch && existingMatch[1]) {
    return { couponCode: existingMatch[1], contactName: resolvedContactName };
  }

  let issuedCode = rawBase;
  if (uniquePerUser) {
    const randSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    issuedCode = `${rawBase}-${randSuffix}`;
  }

  const tags = Array.isArray(contact?.tags) ? [...contact.tags] : [];
  if (!tags.includes('VIP')) tags.push('VIP');
  if (!tags.includes(crmTag)) tags.push(crmTag);

  const noteEntry = `${markerPrefix}${issuedCode}`;
  const updatedNotes = existingNotes ? `${existingNotes}\n${noteEntry}` : noteEntry;

  await Contact.findByIdAndUpdate(contact.id || contact._id, {
    tags,
    notes: updatedNotes,
    lastActive: new Date(),
  });
  console.log(`🎟️ [FlowRunner] Issued private VIP coupon "${issuedCode}" for ${chatId} (CRM tag: ${crmTag})`);
  return { couponCode: issuedCode, contactName: resolvedContactName };
};

const formatButtonsForMeta = (nodeButtons = []) => {
  if (!Array.isArray(nodeButtons)) return [];
  const formatted = [];
  for (const btn of nodeButtons) {
    if (!btn || !btn.text || !String(btn.text).trim()) continue;
    if (btn.type === 'url' || btn.url !== undefined) {
      const rawUrl = String(btn.url || '').trim();
      // Skip empty or placeholder-only URLs so Meta API does not reject the entire DM
      if (!rawUrl || /^https?:\/\/?$/i.test(rawUrl)) {
        console.warn(`⚠️ [FlowRunner] Skipping URL button "${btn.text}" because URL is empty.`);
        continue;
      }
      formatted.push({ text: String(btn.text).trim(), url: rawUrl });
    } else {
      formatted.push({
        text: String(btn.text).trim(),
        payload: btn.payload || String(btn.text).trim(),
      });
    }
  }
  return formatted;
};

const resolveWorkspaceSettings = async (userId, workspaceId, preloadedSettings = null) => {
  if (preloadedSettings) return preloadedSettings;
  if (workspaceId) {
    const wsSettings = await Settings.findOne({ userId, workspaceId });
    if (wsSettings) return wsSettings;
  }
  return await Settings.findOne({ userId });
};

const resolveActiveToken = (platform, userSettings, passedToken = null) => {
  if (passedToken) return passedToken;
  if (platform === 'facebook') {
    return (
      userSettings?.facebookAccessToken ||
      userSettings?.instagramAccessToken ||
      process.env.META_PAGE_ACCESS_TOKEN
    );
  }
  return (
    userSettings?.instagramAccessToken ||
    userSettings?.facebookAccessToken ||
    process.env.META_PAGE_ACCESS_TOKEN
  );
};

const fetchInstagramProfileName = async (chatId, accessToken) => {
  if (!chatId || !accessToken) return null;
  try {
    const res = await axios.get(`https://graph.facebook.com/v19.0/${chatId}`, {
      params: { fields: 'name,username', access_token: accessToken },
      timeout: 2000,
    });
    if (res.data?.username) return `@${res.data.username}`;
    if (res.data?.name) return res.data.name;
  } catch {
    // Non-fatal: fallback to chatId
  }
  return null;
};

const findOrCreateContactRecord = async ({
  userId,
  sharedUids = null,
  workspaceId = null,
  chatId,
  platform = 'instagram',
  senderName = '',
  accessToken = null,
}) => {
  const uids = Array.isArray(sharedUids) && sharedUids.length > 0 ? sharedUids : [userId];
  const query = { chatId, userId: uids.length > 1 ? { $in: uids } : uids[0] };
  if (workspaceId) query.workspaceId = workspaceId;

  let contact = await Contact.findOne(query);
  if (!contact) {
    let resolvedName = senderName;
    if (!resolvedName && platform === 'instagram' && accessToken) {
      resolvedName = (await fetchInstagramProfileName(chatId, accessToken)) || '';
    }
    const created = new Contact({
      userId,
      ...(workspaceId ? { workspaceId } : {}),
      chatId,
      name: resolvedName || chatId,
      tags: [],
      notes: '',
      platform: platform || 'instagram',
      totalMessages: 1,
      lastActive: new Date(),
    });
    await created.save();
    contact = created;
  }
  return contact;
};

export const syncEmailLeadToCrm = async ({
  userId,
  sharedUids = null,
  workspaceId = null,
  chatId,
  platform = 'instagram',
  email,
  crmTag = 'Email Lead',
  crmWebhookUrl = '',
  flowId = null,
  flowName = '',
  campaignId = null,
  senderName = '',
  accessToken = null,
}) => {
  const contact = await findOrCreateContactRecord({
    userId,
    sharedUids,
    workspaceId,
    chatId,
    platform,
    senderName,
    accessToken,
  });

  const existingTags = Array.isArray(contact.tags) ? [...contact.tags] : [];
  const tagToAdd = (crmTag || 'Email Lead').trim();
  if (tagToAdd && !existingTags.includes(tagToAdd)) {
    existingTags.push(tagToAdd);
  }

  const contactDbId = contact.id || contact._id;
  const updatedContact = await Contact.findByIdAndUpdate(
    contactDbId,
    {
      email,
      tags: existingTags,
      platform: platform || contact.platform || 'instagram',
      pendingCampaignId: null,
      lastActive: new Date(),
      totalMessages: (contact.totalMessages || 0) + 1,
    },
    { new: true }
  );

  if (crmWebhookUrl && /^https?:\/\//i.test(crmWebhookUrl.trim())) {
    axios
      .post(
        crmWebhookUrl.trim(),
        {
          event: 'email_lead_captured',
          email,
          chatId,
          name: updatedContact?.name || contact.name || senderName || chatId,
          platform: platform || 'instagram',
          tags: existingTags,
          flowId,
          flowName,
          campaignId,
          workspaceId,
          capturedAt: new Date().toISOString(),
        },
        { timeout: 5000 }
      )
      .catch((err) => {
        console.warn('⚠️ [CRM Sync] External CRM webhook failed (non-fatal):', err.message);
      });
  }

  console.log(`✅ [CRM Sync] Saved email "${email}" for contact ${chatId} with tag "${tagToAdd}"`);
  return { contact: updatedContact || contact, tags: existingTags };
};

const emitMessageToSocket = async (msg, userId, workspaceId, options = {}) => {
  try {
    let io = options.io;
    let sharedUids = options.sharedUids;
    if (!io || !sharedUids) {
      const idxMod = await import('../index.js');
      io = io || idxMod.io;
      sharedUids = sharedUids || idxMod.getSharedUserIdsSync(userId, workspaceId);
    }
    if (io && Array.isArray(sharedUids)) {
      sharedUids.forEach((uid) => {
        io.to(uid).emit('new_message', msg);
      });
    }
  } catch (err) {
    console.warn('⚠️ [FlowRunner] Socket emit warning:', err.message);
  }
};

const dispatchOutboundMessage = async ({
  effectiveUserId,
  contactId,
  platform,
  text,
  mediaUrl = '',
  buttons = [],
  activeToken,
  commentId = null,
  workspaceId = null,
  options = {},
}) => {
  const sent = await sendMessageToInstagram(
    platform,
    contactId,
    text,
    mediaUrl,
    effectiveUserId,
    '',
    activeToken,
    buttons,
    '',
    commentId
  );

  const aiMsg = new Message({
    userId: effectiveUserId,
    workspaceId: workspaceId || null,
    chatId: contactId,
    sender: 'AI Agent',
    text,
    type: 'sent',
    platform,
    isAI: true,
    timestamp: new Date(),
  });
  await aiMsg.save();
  await emitMessageToSocket(aiMsg, effectiveUserId, workspaceId, options);
  return sent;
};

const resolveOutgoingTargetNode = (currentNode, nodes, edges, vars = {}) => {
  const outgoingEdges = edges.filter((e) => e.source === currentNode.id);
  if (outgoingEdges.length === 0) return null;

  if (currentNode.type === 'condition') {
    if (vars.conditionResult === false) {
      const falseEdge = outgoingEdges.find(
        (e) => e.sourceHandle === 'false' || e.label === 'False' || e.data?.label === 'False'
      );
      return falseEdge ? (nodes.find((n) => n.id === falseEdge.target) || null) : null;
    }
    if (vars.email || vars.conditionResult === true) {
      const trueEdge = outgoingEdges.find(
        (e) => e.sourceHandle === 'true' || e.label === 'True' || e.data?.label === 'True'
      );
      return nodes.find((n) => n.id === (trueEdge?.target || outgoingEdges[0].target)) || null;
    }
    const trueEdge = outgoingEdges.find(
      (e) => e.sourceHandle === 'true' || e.label === 'True' || e.data?.label === 'True'
    );
    return nodes.find((n) => n.id === (trueEdge?.target || outgoingEdges[0].target)) || null;
  }

  // Prefer explicit 'next' or 'action' handle over 'no_response'
  const preferredEdge =
    outgoingEdges.find((e) => e.sourceHandle === 'next') ||
    outgoingEdges.find((e) => e.sourceHandle === 'action') ||
    outgoingEdges.find((e) => e.sourceHandle !== 'no_response') ||
    outgoingEdges[0];

  return nodes.find((n) => n.id === preferredEdge?.target) || null;
};

const isLegacyHideCommentNode = (node) =>
  node?.type === 'message' &&
  node?.data?.title === 'System Action' &&
  String(node?.data?.text || '').toLowerCase().includes('hide comment');

const isModerationConditionNode = (node) =>
  node?.type === 'condition' &&
  (node?.data?.conditionType === 'ai_sentiment_moderation' ||
    node?.data?.useAiFilter !== undefined ||
    String(node?.data?.condition || '').toLowerCase().includes('negative') ||
    String(node?.data?.condition || '').toLowerCase().includes('spam') ||
    String(node?.data?.condition || '').toLowerCase().includes('sentiment'));

const isFollowConditionNode = (node) =>
  node?.type === 'condition' &&
  !isModerationConditionNode(node) &&
  (node?.data?.conditionType === 'is_follower' ||
    node?.data?.requireFollowGate === true ||
    String(node?.data?.condition || '').toLowerCase().includes('follow'));

const resolveProfileUrl = (platform, userSettings = null, condNode = null) => {
  const customUrl = String(condNode?.data?.profileUrl || '').trim();
  if (customUrl && /^https?:\/\//i.test(customUrl)) {
    return customUrl;
  }
  if (platform === 'facebook') {
    const fbId = userSettings?.facebookPageId;
    return fbId ? `https://www.facebook.com/${fbId}` : 'https://www.facebook.com/';
  }
  const igUsername = userSettings?.connectedInstagramName || userSettings?.instagramUsername;
  return igUsername ? `https://www.instagram.com/${String(igUsername).replace(/^@/, '').trim()}/` : 'https://www.instagram.com/';
};

const verifyContactFollows = async (platform, chatId, effectiveUserId, userSettings, contact = null) => {
  if (platform === 'facebook') {
    return Array.isArray(contact?.tags) && (contact.tags.includes('FacebookFollower') || contact.tags.includes('Follower'));
  }
  return await checkFollowerStatus(platform || 'instagram', chatId, effectiveUserId, userSettings);
};

const buildFollowGateButtons = ({ flowId, condNode, askNode, platform, userSettings, isRetry = false }) => {
  const profileLabel = String(condNode?.data?.profileButtonText || 'View Profile').trim() || 'View Profile';
  const recheckLabel = isRetry
    ? (String(condNode?.data?.retryButtonText || 'Try Again! ✅').trim() || 'Try Again! ✅')
    : (String(condNode?.data?.recheckButtonText || "I've Followed! ✅").trim() || "I've Followed! ✅");
  const profileUrl = resolveProfileUrl(platform, userSettings, condNode);
  const payload = `FLOW_CHECK_FOLLOW:${flowId}:${condNode?.id || '2'}:${askNode?.id || '4'}`;

  const existingCustom = formatButtonsForMeta(askNode?.data?.buttons || []);
  if (existingCustom.length > 0) {
    const hasPostback = existingCustom.some((b) => !b.url);
    return hasPostback ? existingCustom : [...existingCustom.slice(0, 2), { text: recheckLabel, payload }];
  }

  return [
    { text: profileLabel, url: profileUrl },
    { text: recheckLabel, payload }
  ];
};

const addFollowerTagToContact = async (contact, platform) => {
  if (!contact) return contact;
  const existingTags = Array.isArray(contact.tags) ? [...contact.tags] : [];
  let changed = false;
  if (!existingTags.includes('Follower')) {
    existingTags.push('Follower');
    changed = true;
  }
  if (platform === 'facebook' && !existingTags.includes('FacebookFollower')) {
    existingTags.push('FacebookFollower');
    changed = true;
  }
  const update = { pendingCampaignId: null, lastActive: new Date() };
  if (changed) update.tags = existingTags;
  return await Contact.findByIdAndUpdate(contact.id || contact._id, update, { new: true });
};

const executeFromNode = async ({
  flow,
  nodes,
  edges,
  startNode,
  effectiveUserId,
  contactId,
  platform,
  initialText = '',
  commentId = null,
  workspaceId = null,
  activeToken,
  options = {},
  vars = {},
  skipWaitOnStartNode = false,
}) => {
  let currentNode = startNode;
  let usedCommentId = commentId;
  let iterations = 0;
  const MAX_NODES = 12;

  while (currentNode && iterations < MAX_NODES) {
    iterations++;
    console.log(`🚀 Executing Node: ${currentNode.id} (${currentNode.type})`);

    if (currentNode.type === 'condition') {
      if (isModerationConditionNode(currentNode)) {
        const modEval = await evaluateCommentModeration(initialText, currentNode.data || {});
        vars.moderationEval = modEval;
        vars.conditionResult = Boolean(modEval.shouldHide);
      } else if (isFollowConditionNode(currentNode)) {
        const contact = await findOrCreateContactRecord({
          userId: effectiveUserId,
          sharedUids: options.sharedUids,
          workspaceId,
          chatId: contactId,
          platform,
          senderName: options.senderName || vars.name || '',
          accessToken: activeToken,
        });
        const isFollowing = await verifyContactFollows(
          platform,
          contactId,
          effectiveUserId,
          options.userSettings || null,
          contact
        );
        vars.conditionResult = Boolean(isFollowing);
        if (isFollowing) {
          await addFollowerTagToContact(contact, platform);
          vars.lastFollowConditionNode = null;
          console.log(`✅ [FlowRunner] Follow Gate VERIFIED for ${contactId}. Sending reward.`);
        } else {
          vars.lastFollowConditionNode = currentNode;
          console.log(`🔒 [FlowRunner] Follow Gate: ${contactId} not following yet. Routing to Ask-to-Follow.`);
        }
      } else {
        delete vars.conditionResult;
      }
    }

    if (currentNode.type === 'message' && !isLegacyHideCommentNode(currentNode)) {
      if (isVipCouponNode(currentNode.data)) {
        const vipRes = await resolvePrivateVipCoupon({
          flow,
          nodeData: currentNode.data,
          effectiveUserId,
          sharedUids: options.sharedUids,
          workspaceId,
          chatId: contactId,
          platform,
          senderName: options.senderName || vars.name || '',
          accessToken: activeToken,
        });
        vars.couponCode = vipRes.couponCode;
        if (vipRes.contactName) vars.name = vipRes.contactName;
      }
      const rawText = currentNode.data?.text || 'Hello!';
      const text = interpolateVariables(rawText, vars);
      const mediaUrl = currentNode.data?.mediaUrl || '';
      const isFollowGatePrompt =
        Boolean(vars.lastFollowConditionNode && vars.conditionResult === false) ||
        currentNode.data?.isFollowGatePrompt === true;

      const flowId = flow.id || flow._id;
      const condNodeForFollow = vars.lastFollowConditionNode || nodes.find(isFollowConditionNode) || null;
      const formattedButtons = isFollowGatePrompt
        ? buildFollowGateButtons({
            flowId,
            condNode: condNodeForFollow,
            askNode: currentNode,
            platform,
            userSettings: options.userSettings || null,
            isRetry: false,
          })
        : formatButtonsForMeta(currentNode.data?.buttons || []);

      await dispatchOutboundMessage({
        effectiveUserId,
        contactId,
        platform,
        text,
        mediaUrl,
        buttons: formattedButtons,
        activeToken,
        commentId: usedCommentId,
        workspaceId,
        options,
      });
      usedCommentId = null;

      if (isFollowGatePrompt) {
        const source = options.source || (commentId ? 'comment' : 'dm');
        const condId = condNodeForFollow?.id || '2';
        const waitToken = `FLOW_FOLLOW_WAIT:${flowId}:${condId}:${currentNode.id}:0:${Date.now()}:${source}`;
        const contact = await findOrCreateContactRecord({
          userId: effectiveUserId,
          sharedUids: options.sharedUids,
          workspaceId,
          chatId: contactId,
          platform,
          senderName: options.senderName || vars.name || '',
          accessToken: activeToken,
        });
        await Contact.findByIdAndUpdate(contact.id || contact._id, {
          pendingCampaignId: waitToken,
          lastActive: new Date(),
        });
        vars.lastFollowConditionNode = null;
        console.log(`⏸️ [FlowRunner] Flow "${flow.name}" paused waiting for follow verification from ${contactId}.`);
        return { paused: true, waitingForFollow: true, waitingNodeId: currentNode.id };
      }

      // Pause execution if this message node collects an email / waits for contact reply
      const shouldWaitForEmail =
        isEmailCaptureNode(currentNode) && !(skipWaitOnStartNode && iterations === 1);

      if (shouldWaitForEmail) {
        const flowId = flow.id || flow._id;
        const source = options.source || (commentId ? 'comment' : 'dm');
        const waitToken = `FLOW_WAIT:${flowId}:${currentNode.id}:0:${Date.now()}:${source}`;
        const contact = await findOrCreateContactRecord({
          userId: effectiveUserId,
          sharedUids: options.sharedUids,
          workspaceId,
          chatId: contactId,
          platform,
          senderName: options.senderName || vars.name || '',
          accessToken: activeToken,
        });
        await Contact.findByIdAndUpdate(contact.id || contact._id, {
          pendingCampaignId: waitToken,
          lastActive: new Date(),
        });
        console.log(`⏸️ [FlowRunner] Flow "${flow.name}" paused on node ${currentNode.id} waiting for email from ${contactId}.`);
        return { paused: true, waitingNodeId: currentNode.id };
      }
    }

    if (currentNode.type === 'ai') {
      const responseText = await generateAIResponse(
        effectiveUserId,
        initialText || 'Continue Conversation',
        workspaceId
      );
      await dispatchOutboundMessage({
        effectiveUserId,
        contactId,
        platform,
        text: responseText,
        mediaUrl: '',
        buttons: [],
        activeToken,
        commentId: usedCommentId,
        workspaceId,
        options,
      });
      usedCommentId = null;
    }

    if (currentNode.type === 'action' || isLegacyHideCommentNode(currentNode)) {
      const act = isLegacyHideCommentNode(currentNode) ? 'hide_comment' : currentNode.data?.action;

      if (act === 'hide_comment' || act === 'delete_comment') {
        const modOutcome = await moderateAndLogComment({
          platform,
          commentId: usedCommentId,
          mediaId: options.mediaId || null,
          text: initialText,
          userId: effectiveUserId,
          workspaceId,
          chatId: contactId,
          senderName: vars.name || options.senderName || '',
          activeToken,
          ruleId: flow.id || flow._id,
          ruleType: 'flow',
          ruleName: flow.name || 'Hide Negative / Spam Comments',
          moderationConfig: {
            ...(currentNode.data || {}),
            moderationAction: act === 'delete_comment' ? 'delete' : 'hide'
          },
          sharedUids: options.sharedUids,
          io: options.io,
          preEvaluated: vars.moderationEval || {
            shouldHide: true,
            sentiment: 'negative',
            category: 'negative',
            severity: 'medium',
            confidence: 0.85,
            reason: 'Flow moderation action triggered',
            method: 'flow'
          }
        });
        vars.moderationOutcome = modOutcome;
        usedCommentId = null;
      } else if (act === 'set_tag' || act === 'tag_contact') {
        const tag = currentNode.data?.tagValue;
        const contact = await findOrCreateContactRecord({
          userId: effectiveUserId,
          sharedUids: options.sharedUids,
          workspaceId,
          chatId: contactId,
          platform,
          accessToken: activeToken,
        });
        const tags = Array.isArray(contact.tags) ? [...contact.tags] : [];
        if (tag && !tags.includes(tag)) {
          tags.push(tag);
          await Contact.findByIdAndUpdate(contact.id || contact._id, { tags });
        }
      }
    }

    if (currentNode.type === 'wait') {
      const delay = Math.min(parseInt(currentNode.data?.delay, 10) || 2, 10);
      await new Promise((r) => setTimeout(r, delay * 1000));
    }

    currentNode = resolveOutgoingTargetNode(currentNode, nodes, edges, vars);
    if (currentNode) {
      console.log(`➡️ Moving to next node: ${currentNode.id} (${currentNode.type})`);
    }
  }

  return {
    completed: true,
    moderated: Boolean(vars.moderationOutcome?.hidden),
    moderationOutcome: vars.moderationOutcome || null,
    moderationEval: vars.moderationEval || null
  };
};

/**
 * FlowRunner Engine
 * Interprets and executes node-based automation graphs
 */
export const runFlow = async (
  userId,
  flowId,
  contactId,
  platform,
  initialText = '',
  commentId = null,
  workspaceId = null,
  options = {}
) => {
  try {
    let flow = await Flow.findById(flowId);
    if (!flow) {
      const flowQuery = { id: flowId, userId };
      if (workspaceId) flowQuery.workspaceId = workspaceId;
      flow = await Flow.findOne(flowQuery);
    }
    if (!flow || flow.status !== 'Active') return;

    const effectiveUserId = flow.userId || userId;
    const contactQuery = { chatId: contactId, userId: effectiveUserId };
    if (workspaceId) contactQuery.workspaceId = workspaceId;
    const existingContact = await Contact.findOne(contactQuery);
    if (existingContact && existingContact.isBotMuted) return;

    const nodes = parseJsonField(flow.nodes);
    const edges = parseJsonField(flow.edges);

    let startNode = nodes.find((n) => n.type === 'trigger');
    if (!startNode && nodes.length > 0) {
      startNode = nodes[0];
    }
    if (!startNode) {
      console.log('⚠️ Flow is completely empty, nothing to execute.');
      return;
    }

    const userSettings = await resolveWorkspaceSettings(effectiveUserId, workspaceId, options.userSettings);
    const activeToken = resolveActiveToken(platform, userSettings, options.passedToken);

    return await executeFromNode({
      flow,
      nodes,
      edges,
      startNode,
      effectiveUserId,
      contactId,
      platform,
      initialText,
      commentId,
      workspaceId,
      activeToken,
      options,
      vars: { name: existingContact?.name || options.senderName || '' },
    });
  } catch (err) {
    console.error('❌ FlowRunner Error:', err.message);
  }
};

/**
 * Re-verifies follow status for a contact paused at a Flow Follow Gate and delivers the reward node if following.
 */
export const verifyFlowFollowAndContinue = async ({
  userId,
  contact,
  platform,
  workspaceId = null,
  passedToken = null,
  userSettings = null,
  sharedUids = null,
  io = null,
  flowIdOverride = null,
  condNodeIdOverride = null,
  askNodeIdOverride = null,
  isPostbackClick = false,
  bypassFollowApi = false,
}) => {
  try {
    const pendingVal = contact?.pendingCampaignId || '';
    let flowId = flowIdOverride;
    let condNodeId = condNodeIdOverride;
    let askNodeId = askNodeIdOverride;
    let retryCount = 0;

    if (pendingVal.startsWith('FLOW_FOLLOW_WAIT:')) {
      const parts = pendingVal.split(':');
      flowId = flowId || parts[1];
      condNodeId = condNodeId || parts[2];
      askNodeId = askNodeId || parts[3];
      retryCount = parseInt(parts[4] || '0', 10) || 0;
    }

    if (!flowId) return { handled: false };

    const flow = await Flow.findById(flowId);
    if (!flow || flow.status !== 'Active') {
      if (contact) {
        await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
      }
      return { handled: false };
    }

    const nodes = parseJsonField(flow.nodes);
    const edges = parseJsonField(flow.edges);
    const condNode = nodes.find((n) => n.id === condNodeId) || nodes.find(isFollowConditionNode);
    const askNode = nodes.find((n) => n.id === askNodeId) || null;
    if (!condNode) return { handled: false };

    const effectiveUserId = flow.userId || contact?.userId || userId;
    const resolvedSettings = await resolveWorkspaceSettings(effectiveUserId, workspaceId || contact?.workspaceId, userSettings);
    const activeToken = resolveActiveToken(platform, resolvedSettings, passedToken);
    const chatId = contact?.chatId;
    if (!chatId) return { handled: false };

    let isFollowing = false;
    if (bypassFollowApi) {
      isFollowing = true;
    } else if (platform === 'facebook' && isPostbackClick) {
      isFollowing = true;
    } else {
      isFollowing = await verifyContactFollows(platform, chatId, effectiveUserId, resolvedSettings, contact);
    }

    const options = {
      passedToken: activeToken,
      userSettings: resolvedSettings,
      sharedUids,
      io,
      source: 'dm',
    };

    if (isFollowing) {
      const updatedContact = contact
        ? await addFollowerTagToContact(contact, platform)
        : null;

      const rewardNode = resolveOutgoingTargetNode(condNode, nodes, edges, { conditionResult: true });
      if (rewardNode) {
        await executeFromNode({
          flow,
          nodes,
          edges,
          startNode: rewardNode,
          effectiveUserId,
          contactId: chatId,
          platform,
          initialText: '[FOLLOW_VERIFIED]',
          commentId: null,
          workspaceId: workspaceId || contact?.workspaceId,
          activeToken,
          options,
          vars: { name: updatedContact?.name || contact?.name || 'there' },
        });
      }
      console.log(`🎉 [FlowRunner] Follow verified & freebie delivered for ${chatId} (Flow: ${flow.name})`);
      return { handled: true, followed: true, flow: flow.name };
    }

    if (contact && (isPostbackClick || retryCount < 3)) {
      const retryText =
        condNode.data?.retryMessage ||
        "It looks like you haven't followed yet! Please tap View Profile to hit Follow first, then tap Try Again below. 😊";
      const retryButtons = buildFollowGateButtons({
        flowId: flow.id || flow._id,
        condNode,
        askNode,
        platform,
        userSettings: resolvedSettings,
        isRetry: true,
      });

      await dispatchOutboundMessage({
        effectiveUserId,
        contactId: chatId,
        platform,
        text: retryText,
        buttons: retryButtons,
        activeToken,
        workspaceId: workspaceId || contact.workspaceId,
        options,
      });

      const nextToken = `FLOW_FOLLOW_WAIT:${flow.id || flow._id}:${condNode.id}:${askNode?.id || '4'}:${retryCount + 1}:${Date.now()}:dm`;
      await Contact.findByIdAndUpdate(contact.id || contact._id, {
        pendingCampaignId: nextToken,
        lastActive: new Date(),
      });
      return { handled: true, followed: false, retrying: true };
    }

    if (contact) {
      await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
    }
    return { handled: false };
  } catch (err) {
    console.error('❌ [FlowRunner] verifyFlowFollowAndContinue Error:', err.message);
    return { handled: false };
  }
};

/**
 * Handles an incoming DM reply when a contact is waiting inside a Flow node (e.g. Email Capture or Follow Gate)
 */
export const handleFlowReply = async ({
  userId,
  contact,
  platform,
  text,
  workspaceId = null,
  passedToken = null,
  userSettings = null,
  sharedUids = null,
  io = null,
}) => {
  try {
    const pendingVal = contact?.pendingCampaignId || '';
    if (pendingVal.startsWith('FLOW_FOLLOW_WAIT:')) {
      return await verifyFlowFollowAndContinue({
        userId,
        contact,
        platform,
        workspaceId,
        passedToken,
        userSettings,
        sharedUids,
        io,
        isPostbackClick: text === '[FOLLOW_TRIGGER]' || /follow|done|yes|check|ready/i.test(text || ''),
      });
    }
    if (!pendingVal.startsWith('FLOW_WAIT:')) return { handled: false };

    const parts = pendingVal.split(':');
    const flowId = parts[1];
    const waitingNodeId = parts[2];
    const retryCount = parseInt(parts[3] || '0', 10) || 0;
    const source = parts[5] || 'dm';

    const flow = await Flow.findById(flowId);
    if (!flow || flow.status !== 'Active') {
      await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
      return { handled: false };
    }

    const nodes = parseJsonField(flow.nodes);
    const edges = parseJsonField(flow.edges);
    const waitingNode = nodes.find((n) => n.id === waitingNodeId);

    if (!waitingNode) {
      await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
      return { handled: false };
    }

    const effectiveUserId = flow.userId || contact.userId || userId;
    const resolvedSettings = await resolveWorkspaceSettings(effectiveUserId, workspaceId, userSettings);
    const activeToken = resolveActiveToken(platform, resolvedSettings, passedToken);
    const options = { passedToken: activeToken, userSettings: resolvedSettings, sharedUids, io, source };

    if (isEmailCaptureNode(waitingNode)) {
      const capturedEmail = extractEmailFromText(text);

      if (capturedEmail) {
        const crmTag = waitingNode.data?.crmTag || 'Email Lead';
        const crmWebhookUrl = waitingNode.data?.crmWebhookUrl || '';

        const { contact: updatedContact } = await syncEmailLeadToCrm({
          userId: effectiveUserId,
          sharedUids,
          workspaceId,
          chatId: contact.chatId,
          platform,
          email: capturedEmail,
          crmTag,
          crmWebhookUrl,
          flowId: flow.id || flow._id,
          flowName: flow.name,
          senderName: contact.name,
          accessToken: activeToken,
        });

        // Resolve the next step from waitingNode; if waitingNode is a reminder node (e.g. node #4)
        // with no outgoing 'next' edge, fall back to its parent waiting node's 'next' edge.
        let nextNode = resolveOutgoingTargetNode(waitingNode, nodes, edges, { email: capturedEmail });
        if (!nextNode) {
          const parentEdge = edges.find(
            (e) => e.target === waitingNode.id && e.sourceHandle === 'no_response'
          );
          if (parentEdge) {
            const parentNode = nodes.find((n) => n.id === parentEdge.source);
            if (parentNode) {
              nextNode = resolveOutgoingTargetNode(parentNode, nodes, edges, { email: capturedEmail });
            }
          }
        }

        if (nextNode) {
          await executeFromNode({
            flow,
            nodes,
            edges,
            startNode: nextNode,
            effectiveUserId,
            contactId: contact.chatId,
            platform,
            initialText: text,
            commentId: null,
            workspaceId,
            activeToken,
            options,
            vars: {
              email: capturedEmail,
              name: updatedContact?.name || contact.name || 'there',
            },
          });
        }

        return { handled: true, emailCaptured: capturedEmail, flow: flow.name };
      }

      // No valid email detected in reply
      if (retryCount < 2) {
        const retryMsg =
          waitingNode.data?.invalidReplyText ||
          "That doesn't look like a valid email address 😅 Please reply with a valid email (e.g. name@example.com) so we can send your resource! 📧";

        await dispatchOutboundMessage({
          effectiveUserId,
          contactId: contact.chatId,
          platform,
          text: retryMsg,
          activeToken,
          workspaceId,
          options,
        });

        const nextWaitToken = `FLOW_WAIT:${flowId}:${waitingNodeId}:${retryCount + 1}:${Date.now()}:dm`;
        await Contact.findByIdAndUpdate(contact.id || contact._id, {
          pendingCampaignId: nextWaitToken,
          lastActive: new Date(),
        });

        return { handled: true, invalidEmailPrompted: true };
      }

      // Max retries reached — clear wait state so user is never trapped
      await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
      return { handled: false };
    }

    // Generic wait node fallback: clear wait state and proceed
    await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
    const nextNode = resolveOutgoingTargetNode(waitingNode, nodes, edges);
    if (nextNode) {
      await executeFromNode({
        flow,
        nodes,
        edges,
        startNode: nextNode,
        effectiveUserId,
        contactId: contact.chatId,
        platform,
        initialText: text,
        commentId: null,
        workspaceId,
        activeToken,
        options,
        vars: { name: contact.name || 'there' },
      });
      return { handled: true, flow: flow.name };
    }

    return { handled: false };
  } catch (err) {
    console.error('❌ [FlowRunner] handleFlowReply Error:', err.message);
    return { handled: false };
  }
};

/**
 * Checks contacts waiting on a Flow node and sends the 'no_response' reminder once (when 24h DM window is open).
 */
let isStaleReminderSweepRunning = false;
export const processStaleFlowReminders = async () => {
  if (isStaleReminderSweepRunning) return;
  isStaleReminderSweepRunning = true;
  try {
    const waitingContacts = await Contact.find({ pendingCampaignId: { $ne: null } }).limit(200);
    if (!Array.isArray(waitingContacts) || waitingContacts.length === 0) return;

    const REMINDER_DELAY_MS = 2 * 60 * 1000;
    const now = Date.now();

    for (const contact of waitingContacts) {
      const pending = contact.pendingCampaignId;
      if (typeof pending !== 'string' || !pending.startsWith('FLOW_WAIT:')) continue;

      const parts = pending.split(':');
      const flowId = parts[1];
      const waitingNodeId = parts[2];
      const retryCount = parseInt(parts[3] || '0', 10) || 0;
      const timestampMs = parseInt(parts[4] || '0', 10) || 0;
      const source = parts[5] || 'dm';

      // Only send timed follow-ups once, and only for DM-initiated sessions where 24h window is open
      if (retryCount !== 0 || source !== 'dm' || !timestampMs) continue;
      if (now - timestampMs < REMINDER_DELAY_MS) continue;

      const flow = await Flow.findById(flowId);
      if (!flow || flow.status !== 'Active') {
        await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
        continue;
      }

      const nodes = parseJsonField(flow.nodes);
      const edges = parseJsonField(flow.edges);
      const noResponseEdge = edges.find(
        (e) => e.source === waitingNodeId && e.sourceHandle === 'no_response'
      );
      if (!noResponseEdge) continue;

      const reminderNode = nodes.find((n) => n.id === noResponseEdge.target);
      if (!reminderNode) continue;

      const effectiveUserId = flow.userId || contact.userId;
      const userSettings = await resolveWorkspaceSettings(effectiveUserId, contact.workspaceId);
      const activeToken = resolveActiveToken(contact.platform || 'instagram', userSettings);

      const text = interpolateVariables(reminderNode.data?.text || '', {
        name: contact.name || 'there',
      });
      if (!text) continue;

      await dispatchOutboundMessage({
        effectiveUserId,
        contactId: contact.chatId,
        platform: contact.platform || 'instagram',
        text,
        buttons: formatButtonsForMeta(reminderNode.data?.buttons || []),
        activeToken,
        workspaceId: contact.workspaceId,
      });

      const updatedToken = `FLOW_WAIT:${flowId}:${reminderNode.id}:1:${now}:dm`;
      await Contact.findByIdAndUpdate(contact.id || contact._id, {
        pendingCampaignId: updatedToken,
        lastActive: new Date(),
      });
      console.log(`🔔 [FlowRunner] Sent no-response reminder to ${contact.chatId} for flow "${flow.name}"`);
    }
  } catch (err) {
    console.warn('⚠️ [FlowRunner] processStaleFlowReminders warning:', err.message);
  } finally {
    isStaleReminderSweepRunning = false;
  }
};
