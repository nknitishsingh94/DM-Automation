import Settings from '../../models/Settings.js';
import Contact from '../../models/Contact.js';
import Campaign from '../../models/Campaign.js';
import Flow from '../../models/Flow.js';
import Message from '../../models/Message.js';
import User from '../../models/User.js';
import { sendMessageToInstagram, sendPublicComment, checkFollowerStatus } from '../../utils/metaApi.js';
import { generateAIResponse } from '../../utils/aiHandler.js';
import { getSharedUserIdsSync, settingsCache, campaignsCache, io, runFlow } from '../../index.js';
import { handleFlowReply, extractEmailFromText, syncEmailLeadToCrm } from '../../utils/FlowRunner.js';
import { isModerationFlow, isModerationCampaign, moderateAndLogComment } from '../../utils/commentModeration.js';

export const processAutoReply = async (userId, platform, chatId, text, source = 'dm', commentId = null, passedToken = null, mediaId = null, workspaceId = null, senderName = null) => {
  const queryUserId = userId;
  
  text = typeof text === 'string' ? text : '';

  // Subscription Expiry & Plan Limit Enforcement
  try {
    const userObj = await User.findById(userId);
    if (userObj) {
      if (userObj.plan && userObj.plan !== 'free' && userObj.planExpiryDate) {
        if (new Date(userObj.planExpiryDate) < new Date()) {
          console.log(`⏰ Subscription EXPIRED for User ${userId} (${userObj.planExpiryDate}). Reverting to Free Plan.`);
          userObj.plan = 'free';
          userObj.planExpiryDate = null;
          await userObj.save();
        }
      }

      const userPlan = (userObj.plan || 'free').toLowerCase();
      if (userPlan === 'free') {
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0,0,0,0);
        const monthlyCount = await Message.countDocuments({ userId, type: 'sent', isAI: true, timestamp: { $gte: startOfMonth } });
        if (monthlyCount >= 50) {
          console.log(`🚫 Free Plan Monthly Automation Limit Reached (${monthlyCount}/50) for User ${userId}. Automations paused.`);
          return { skipped: true, reason: 'free_plan_limit_reached' };
        }
      }
    }
  } catch (subErr) {
    console.warn("⚠️ Subscription check warning:", subErr.message);
  }
  
  let userSettingsQuery = { userId };
  let contactQuery = { userId, chatId };
  const sharedUids = getSharedUserIdsSync(userId, workspaceId);
  if (workspaceId) {
    userSettingsQuery.workspaceId = workspaceId;
    contactQuery = { userId: { $in: sharedUids }, chatId, workspaceId };
  }
  
  let cachedSettings = null;
  if (workspaceId) {
    cachedSettings = settingsCache.get(`${userId.toString()}_${workspaceId.toString()}`);
  } else {
    for (const [key, s] of settingsCache.entries()) {
      if (key.startsWith(`${userId.toString()}_`)) {
        cachedSettings = s;
        break;
      }
    }
  }

  const [contact, userSettings] = await Promise.all([
    Contact.findOne(contactQuery),
    cachedSettings ? Promise.resolve(cachedSettings) : Settings.findOne(userSettingsQuery)
  ]);

  if (contact && contact.isBotMuted) {
    console.log(`🔇 Bot is muted for contact ${chatId}. Skipping auto-reply.`);
    return { skipped: true, reason: 'muted' };
  }

  if (contact && contact.pendingCampaignId && (contact.pendingCampaignId.startsWith('FLOW_WAIT:') || contact.pendingCampaignId.startsWith('FLOW_FOLLOW_WAIT:')) && source !== 'comment') {
    const flowReplyResult = await handleFlowReply({
      userId,
      contact,
      platform,
      text,
      workspaceId,
      passedToken,
      userSettings,
      sharedUids,
      io
    });
    if (flowReplyResult?.handled) {
      return flowReplyResult;
    }
  }

  if (contact && contact.pendingCampaignId && contact.pendingCampaignId.startsWith('EMAIL_WAIT:') && source !== 'comment') {
    const [, pendingCampId, retryStr] = contact.pendingCampaignId.split(':');
    const retries = parseInt(retryStr || '0', 10) || 0;
    const emailMatch = await Campaign.findById(pendingCampId);

    if (emailMatch && emailMatch.status === 'Active') {
      const activeToken = passedToken || (platform === 'facebook' ? (userSettings?.facebookAccessToken || userSettings?.instagramAccessToken) : (userSettings?.instagramAccessToken || userSettings?.facebookAccessToken)) || process.env.META_PAGE_ACCESS_TOKEN;
      const capturedEmail = extractEmailFromText(text);

      if (capturedEmail) {
        await syncEmailLeadToCrm({
          userId: emailMatch.userId || userId,
          sharedUids,
          workspaceId,
          chatId,
          platform,
          email: capturedEmail,
          crmTag: emailMatch.crmTag || 'Email Lead',
          crmWebhookUrl: emailMatch.crmWebhookUrl || '',
          campaignId: emailMatch._id || emailMatch.id,
          senderName: contact.name,
          accessToken: activeToken
        });

        const rawSuccess = emailMatch.emailSuccessResponse || "Awesome! Your email {{email}} has been saved to our CRM. 🎉";
        const successText = rawSuccess.replace(/\{\{\s*email\s*\}\}/gi, capturedEmail);
        const sent = await sendMessageToInstagram(platform, chatId, successText, emailMatch.mediaUrl || emailMatch.videoUrl || emailMatch.linkUrl, userId, emailMatch.buttonText, activeToken, emailMatch.buttons);
        if (sent) {
          const autoReply = new Message({
            userId,
            workspaceId,
            chatId: chatId || 'default',
            sender: 'AI Agent',
            text: successText,
            type: 'sent',
            platform,
            isAI: true,
            campaignId: emailMatch._id,
            timestamp: new Date()
          });
          await autoReply.save().catch(() => {});
          sharedUids.forEach(uid => io.to(uid).emit('new_message', autoReply));
        }
        return { email_captured: capturedEmail, campaign: emailMatch.name };
      } else if (retries < 2) {
        const retryMsg = "Please reply with a valid email address (e.g. name@example.com) so we can save it and continue! 📧";
        await sendMessageToInstagram(platform, chatId, retryMsg, '', userId, '', activeToken);
        await Contact.findByIdAndUpdate(contact.id || contact._id, {
          pendingCampaignId: `EMAIL_WAIT:${pendingCampId}:${retries + 1}`,
          lastActive: new Date()
        });
        return { invalid_email_prompted: true };
      } else {
        await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
      }
    } else {
      await Contact.findByIdAndUpdate(contact.id || contact._id, { pendingCampaignId: null });
    }
  }

  if (contact && contact.pendingCampaignId && !contact.pendingCampaignId.startsWith('OPENING:') && !contact.pendingCampaignId.startsWith('FLOW_WAIT:') && !contact.pendingCampaignId.startsWith('FLOW_FOLLOW_WAIT:') && !contact.pendingCampaignId.startsWith('EMAIL_WAIT:')) {
    console.log(`📡 [DESKTOP FALLBACK] User ${chatId} has pending campaign ${contact.pendingCampaignId}. Checking follow status...`);
    
    const pendingId = contact.pendingCampaignId;
    const match = await Campaign.findById(pendingId);
    if (match && match.status === 'Active') {
      let isFollowing = platform === 'facebook' ? true : await checkFollowerStatus(platform, chatId, userId, userSettings);
      
      const activeToken = passedToken || (platform === 'facebook' ? (userSettings?.facebookAccessToken || userSettings?.instagramAccessToken) : (userSettings?.instagramAccessToken || userSettings?.facebookAccessToken)) || process.env.META_PAGE_ACCESS_TOKEN;
      
      if (isFollowing) {
        if (contact && !(Array.isArray(contact.tags) && contact.tags.includes('Follower'))) {
          let updatedTags = Array.isArray(contact.tags) ? [...contact.tags] : [];
          if (!updatedTags.includes('Follower')) updatedTags.push('Follower');
          await Contact.findOneAndUpdate(contactQuery, { tags: updatedTags });
        }
        console.log(`🔓 [DESKTOP SUCCESS] User ${chatId} has now followed! Triggering pending campaign.`);
        let updatedTags = Array.isArray(contact.tags) ? [...contact.tags] : [];
        if (!updatedTags.includes('Follower')) updatedTags.push('Follower');
        await Contact.findOneAndUpdate(contactQuery, { $unset: { pendingCampaignId: 1 }, tags: updatedTags });
        
        if (match.openingMessage && match.openingMessageText) {
          console.log(`📩 Sending OPENING MESSAGE after follow for ${match.name}`);
          const btnText = match.openingMessageButton || "Click to Continue 👇";
          const payload = `CAMP_${match._id}`;
          
          const openingSent = await sendMessageToInstagram(platform, chatId, match.openingMessageText, '', userId, btnText, activeToken, [], payload);
          if (openingSent) {
            await Contact.findOneAndUpdate(
              contactQuery,
              { pendingCampaignId: `OPENING:${match._id}`, lastActive: new Date() },
              { upsert: true }
            );
            return { opening_message_sent: true };
          }
        }
        
        await sendMessageToInstagram(platform, chatId, match.response, match.mediaUrl || match.videoUrl || match.linkUrl, userId, match.buttonText, activeToken, match.buttons);
        await Campaign.findByIdAndUpdate(pendingId, { $inc: { dmsSent: 1 } });
        return { pending_triggered: true };
      } else {
        console.log(`🚫 [DESKTOP FAIL] User ${chatId} still not following. Sending buttons!`);
        const followText = match.unfollowedResponse || "It looks like you haven't followed us yet! Please follow our profile and then click the button below. 👇";
        const checkFollowPayload = `CHECK_FOLLOW_${match._id}`;
        let profileUrl;
        if (platform === 'facebook') {
          const fbId = userSettings?.facebookPageId;
          profileUrl = fbId ? `https://www.facebook.com/${fbId}` : `https://www.facebook.com/`;
        } else {
          const igUsername = userSettings?.connectedInstagramName || userSettings?.instagramUsername;
          profileUrl = igUsername ? `https://www.instagram.com/${igUsername.replace('@', '')}/` : `https://www.instagram.com/`;
        }
        
        const followButtons = [
          { text: 'View Profile', url: profileUrl },
          { text: "I've Followed! ✅", payload: checkFollowPayload }
        ];
        await sendMessageToInstagram(platform, chatId, followText, '', userId, '', activeToken, followButtons, '');
        return { pending_retry: true };
      }
    }
  }

  if (contact && contact.pendingCampaignId && contact.pendingCampaignId.startsWith('OPENING:')) {
    const pendingId = contact.pendingCampaignId.replace('OPENING:', '');
    const match = await Campaign.findById(pendingId);

    if (match && match.status === 'Active') {
      const btnText = (match.openingMessageButton || "Send me the link!").toLowerCase().trim();
      const incomingText = (text || '').toLowerCase().trim();
      
      if (incomingText === btnText || incomingText === 'yes' || incomingText.includes("send")) {
        console.log(`🔓 [DESKTOP SUCCESS] User ${chatId} replied correctly to Opening Message. Triggering final response.`);
        await Contact.findOneAndUpdate(contactQuery, { $unset: { pendingCampaignId: 1 } });

        const activeToken = passedToken || (platform === 'facebook' ? (userSettings?.facebookAccessToken || userSettings?.instagramAccessToken) : (userSettings?.instagramAccessToken || userSettings?.facebookAccessToken)) || process.env.META_PAGE_ACCESS_TOKEN;
        
        let finalResponse = match.response;
        if (match.isAI) {
           try {
             const generated = await generateAIResponse(match.userId, `User just confirmed they want the link. Warmly deliver the content for "${match.triggerKeyword || match.trigger}".`, workspaceId);
             if (generated) {
               finalResponse = generated;
             }
           } catch (e) {
             finalResponse = "Here it is! Click the button below! 👇";
           }
        }

        await sendMessageToInstagram(platform, chatId, finalResponse, match.mediaUrl || match.videoUrl || match.linkUrl, userId, match.buttonText, activeToken, match.buttons);
        await Campaign.findByIdAndUpdate(pendingId, { $inc: { dmsSent: 1 } });
        return { opening_triggered: true };
      } else {
        await Contact.findOneAndUpdate(contactQuery, { $unset: { pendingCampaignId: 1 } });
      }
    }
  } else if (contact && contact.pendingCampaignId && !contact.pendingCampaignId.includes(':')) {
    const incomingText = (text || '').toLowerCase().trim();
    if (incomingText === 'yes' || incomingText.includes("follow") || incomingText.includes("done")) {
      const match = await Campaign.findById(contact.pendingCampaignId);
      if (match && match.status === 'Active') {
        let isFollowing = platform === 'facebook' ? true : await checkFollowerStatus(platform, chatId, userId, userSettings);

        if (isFollowing) {
          if (contact && !(Array.isArray(contact.tags) && contact.tags.includes('Follower'))) {
            let updatedTags = Array.isArray(contact.tags) ? [...contact.tags] : [];
            if (!updatedTags.includes('Follower')) updatedTags.push('Follower');
            await Contact.findOneAndUpdate(contactQuery, { tags: updatedTags });
          }
          console.log(`🔓 [DESKTOP SUCCESS] User ${chatId} replied correctly to Follow Gate.`);
          let updatedTags = Array.isArray(contact.tags) ? [...contact.tags] : [];
          if (!updatedTags.includes('Follower')) updatedTags.push('Follower');
          await Contact.findOneAndUpdate(contactQuery, { $unset: { pendingCampaignId: 1 }, tags: updatedTags });
          const activeToken = passedToken || (platform === 'facebook' ? (userSettings?.facebookAccessToken || userSettings?.instagramAccessToken) : (userSettings?.instagramAccessToken || userSettings?.facebookAccessToken)) || process.env.META_PAGE_ACCESS_TOKEN;
          
          let finalResponse = match.response;
          await sendMessageToInstagram(platform, chatId, finalResponse, match.mediaUrl || match.videoUrl || match.linkUrl, userId, match.buttonText, activeToken, match.buttons);
          await Campaign.findByIdAndUpdate(match._id, { $inc: { dmsSent: 1 } });
          return { follow_triggered: true };
        }
      }
    }
  }

  let cachedCampaignsMerged = [];
  let allCached = true;
  for (const uid of sharedUids) {
    const key = workspaceId ? `${uid}_${workspaceId}` : uid;
    const cached = campaignsCache.get(key);
    if (cached) {
      cachedCampaignsMerged.push(...cached);
    } else {
      allCached = false;
    }
  }

  const flowQuery = { userId: { $in: sharedUids }, status: 'Active' };
  if (workspaceId) flowQuery.workspaceId = workspaceId;
  const campaignQuery = { userId: { $in: sharedUids }, status: 'Active' };
  if (workspaceId) campaignQuery.workspaceId = workspaceId;

  const [activeFlows, activeCampaignsRaw] = await Promise.all([
    Flow.find(flowQuery),
    allCached ? Promise.resolve(cachedCampaignsMerged) : Campaign.find(campaignQuery)
  ]);

  const activeToken = passedToken || (platform === 'facebook' ? (userSettings?.facebookAccessToken || userSettings?.instagramAccessToken) : (userSettings?.instagramAccessToken || userSettings?.facebookAccessToken)) || process.env.META_PAGE_ACCESS_TOKEN;

  // Priority Pass for Comment Moderation Shield (before keyword DMs / public replies!)
  if (source === 'comment' && commentId) {
    const modFlows = activeFlows.filter(isModerationFlow);
    for (const mFlow of modFlows) {
      const kwRaw = (mFlow.triggerKeyword || '*').trim();
      const kws = kwRaw.split(',').map(k => k.toLowerCase().replace(/\s+/g, ' ').trim()).filter(Boolean);
      const cleanUserMsg = text.toLowerCase().replace(/\s+/g, ' ').trim();
      const matchesTrigger = kws.length === 0 || kws.some(k => k === '*' || cleanUserMsg.includes(k));
      if (!matchesTrigger) continue;

      const modRun = await runFlow(userId, mFlow._id || mFlow.id, chatId, platform, text, commentId, workspaceId, {
        passedToken: activeToken,
        userSettings,
        source,
        sharedUids,
        io,
        mediaId,
        senderName: senderName || contact?.name || ''
      });
      if (modRun?.moderated) {
        return {
          moderated: true,
          hidden: true,
          flow: mFlow.name,
          ...modRun
        };
      }
    }

    const modCampaigns = activeCampaignsRaw.filter(isModerationCampaign);
    for (const mc of modCampaigns) {
      const platformMatch = !mc.platform || mc.platform === 'all' || mc.platform === (platform || 'instagram');
      if (!platformMatch) continue;

      const isPostIdValid = mc.postId && mc.postId !== 'any' && mc.postId !== '' && String(mc.postId) !== 'undefined' && String(mc.postId) !== 'null';
      const postMatch = isPostIdValid
        ? Boolean(mediaId && String(mc.postId) === String(mediaId))
        : Boolean(mc.isUniversal || mc.isAnyPost || !mc.postId || String(mc.postId) === 'any');
      if (!postMatch) continue;

      const kwRaw = (mc.trigger || '*').trim();
      const kws = kwRaw.split(',').map(k => k.toLowerCase().replace(/\s+/g, ' ').trim()).filter(Boolean);
      const cleanUserMsg = text.toLowerCase().replace(/\s+/g, ' ').trim();
      const kwMatch = kws.length === 0 || kws.some(k => k === '*' || cleanUserMsg.includes(k));
      if (!kwMatch) continue;

      const modOutcome = await moderateAndLogComment({
        platform,
        commentId,
        mediaId,
        text,
        userId: mc.userId || userId,
        workspaceId,
        chatId,
        senderName: senderName || contact?.name || chatId,
        activeToken,
        ruleId: mc._id || mc.id,
        ruleType: 'campaign',
        ruleName: mc.name || 'Hide Negative / Spam Comments',
        moderationConfig: mc.moderationConfig || {},
        sharedUids,
        io
      });

      if (modOutcome.hidden) {
        await Campaign.findByIdAndUpdate(mc._id || mc.id, { $inc: { dmsSent: 1 } }).catch(() => {});
        return {
          moderated: true,
          hidden: true,
          campaign: mc.name,
          ...modOutcome
        };
      }
    }
  }

  const parseFlowNodes = (flow) => {
    if (Array.isArray(flow?.nodes)) return flow.nodes;
    if (typeof flow?.nodes === 'string') {
      try {
        const parsed = JSON.parse(flow.nodes);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const parseFlowTriggerSource = (flow) => {
    const rawNodes = parseFlowNodes(flow);
    const triggerNode = rawNodes.find(n => n?.type === 'trigger') || null;
    const rawSource = String(triggerNode?.data?.triggerSource || flow?.triggerSource || '').toLowerCase().trim();
    if (rawSource === 'story' || rawSource === 'story_mention' || rawSource === 'story_reply') return 'story';
    if (rawSource === 'dm' || rawSource === 'comment') return rawSource;
    return '';
  };

  const flowMatchesSource = (flow, incomingSource) => {
    const scope = parseFlowTriggerSource(flow);
    if (!scope) return true; // Generic flows work across channels
    if (scope === 'story') return incomingSource === 'story_mention';
    if (scope === 'dm') return incomingSource === 'dm' || incomingSource === 'story_mention';
    if (scope === 'comment') return incomingSource === 'comment';
    return true;
  };

  const matchedFlow = activeFlows
    .filter(f => !isModerationFlow(f) && flowMatchesSource(f, source))
    .sort((a, b) => {
      // On Story events, prioritize Story-specific flows ahead of generic wildcard DM flows
      if (source === 'story_mention') {
        const aStory = parseFlowTriggerSource(a) === 'story' ? 1 : 0;
        const bStory = parseFlowTriggerSource(b) === 'story' ? 1 : 0;
        if (aStory !== bStory) return bStory - aStory;
      }
      const aWild = (a.triggerKeyword || '').trim() === '*' ? 1 : 0;
      const bWild = (b.triggerKeyword || '').trim() === '*' ? 1 : 0;
      return aWild - bWild;
    })
    .find(f => {
      if (!f.triggerKeyword) return false;
      const keywords = f.triggerKeyword.split(',').map(k => k.toLowerCase().replace(/\s+/g, ' ').trim()).filter(Boolean);
      const cleanUserMsg = (text || '').toLowerCase().replace(/\s+/g, ' ').trim();
      return keywords.some(k => k === '*' || cleanUserMsg.includes(k));
    });

  if (matchedFlow) {
    console.log(`🌊 FLOW MATCH: Triggering Flow "${matchedFlow.name}" for Sender: ${chatId}`);
    await runFlow(userId, matchedFlow._id, chatId, platform, text, commentId, workspaceId, {
      passedToken: activeToken,
      userSettings,
      source,
      sharedUids,
      io,
      mediaId,
      senderName: senderName || contact?.name || ''
    });
    if (source === 'comment' && commentId) {
      const flowNodes = parseFlowNodes(matchedFlow);
      const triggerNode = flowNodes.find(n => n.type === 'trigger');
      const replyText = matchedFlow.publicReplyText || triggerNode?.data?.publicReplyText || `Check your DMs! 🚀 I've sent you the info.`;
      await sendPublicComment(platform, commentId, replyText, userId, activeToken);
    }
    return { flow: matchedFlow.name };
  }

  let activeCampaigns = activeCampaignsRaw.filter(c => !isModerationCampaign(c)).sort((a, b) => {
    const aSpecificPost = a.postId && a.postId !== 'any' && a.postId !== '' && String(a.postId) !== 'undefined' && String(a.postId) !== 'null';
    const bSpecificPost = b.postId && b.postId !== 'any' && b.postId !== '' && String(b.postId) !== 'undefined' && String(b.postId) !== 'null';
    if (aSpecificPost && !bSpecificPost) return -1;
    if (!aSpecificPost && bSpecificPost) return 1;
    if (a.trigger === '*' && b.trigger !== '*') return 1;
    if (a.trigger !== '*' && b.trigger === '*') return -1;
    return 0;
  });

  const match = activeCampaigns.find(c => {
    const platformMatch = !c.platform || c.platform === 'all' || c.platform === (platform || 'instagram');
    const hasTriggerDms = c.triggerOnDms === true;
    const hasTriggerComments = c.triggerOnComments === true;
    const hasTriggerStories = c.triggerOnStories === true;
    const hasNoTriggerFlags = !hasTriggerDms && !hasTriggerComments && !hasTriggerStories;
    const triggerDms = hasTriggerDms || c.triggerSource === 'dm' || (hasNoTriggerFlags && !c.triggerSource);
    const triggerComments = hasTriggerComments || c.triggerSource === 'comment';
    const triggerStories = hasTriggerStories || c.triggerSource === 'story_mention';

    const sourceMatch = (source === 'dm' && triggerDms) ||
      (source === 'comment' && triggerComments) ||
      (source === 'story_mention' && triggerStories) ||
      (platform === 'facebook' && source === 'dm' && triggerStories);

    const cleanUserMsg = text.toLowerCase().replace(/\s+/g, ' ').trim();
    const keywords = (c.trigger || '').split(',').map(k => k.toLowerCase().replace(/\s+/g, ' ').trim());
    const keywordMatch = keywords.some(k => {
      if (!k) return false;
      if (k === '*') return true;
      return cleanUserMsg.includes(k);
    });

    let postMatch = true;
    if (source === 'comment') {
      const isPostIdValid = c.postId && c.postId !== 'any' && c.postId !== '' && String(c.postId) !== 'undefined' && String(c.postId) !== 'null';
      if (isPostIdValid) {
        postMatch = !!(mediaId && String(c.postId) === String(mediaId));
      } else {
        const hasNoSpecificPost = !c.postId || String(c.postId) === 'undefined' || String(c.postId) === 'null' || String(c.postId) === 'any' || String(c.postId) === '';
        postMatch = !!(c.isUniversal || c.isAnyPost || hasNoSpecificPost);
      }
    }

    return !!(platformMatch && sourceMatch && keywordMatch && postMatch);
  });

  if (match) {
    let activeToken = passedToken || (platform === 'facebook' ? (userSettings?.facebookAccessToken || userSettings?.instagramAccessToken) : (userSettings?.instagramAccessToken || userSettings?.facebookAccessToken)) || process.env.META_PAGE_ACCESS_TOKEN;

    if (match.requireFollow) {
      console.log(`🚀 UNIVERSAL GATING: Checking follower status for ${chatId}...`);
      let isFollowing = false;
      if (platform === 'facebook') {
        isFollowing = Array.isArray(contact?.tags) && contact.tags.includes('FacebookFollower');
      } else {
        isFollowing = await checkFollowerStatus(platform, chatId, userId, userSettings);
        let currentTags = contact ? (Array.isArray(contact.tags) ? [...contact.tags] : []) : [];
        const hasTag = currentTags.includes('Follower');
        
        if (isFollowing && !hasTag) {
           currentTags.push('Follower');
           await Contact.findOneAndUpdate(contactQuery, { tags: currentTags }, { upsert: true });
        } else if (!isFollowing && hasTag) {
           currentTags = currentTags.filter(t => t !== 'Follower');
           await Contact.findOneAndUpdate(contactQuery, { tags: currentTags }, { upsert: true });
        }
      }

      if (!isFollowing) {
        const followText = match.unfollowedResponse || "Hey! Please follow our account first to get the link! 👇";
        const checkFollowPayload = `CHECK_FOLLOW_${match._id}`;
        let profileUrl;
        if (platform === 'facebook') {
          const fbId = userSettings?.facebookPageId;
          profileUrl = fbId ? `https://www.facebook.com/${fbId}` : `https://www.facebook.com/`;
        } else {
          const igUsername = userSettings?.connectedInstagramName || userSettings?.instagramUsername;
          profileUrl = igUsername ? `https://www.instagram.com/${igUsername.replace('@', '')}/` : `https://www.instagram.com/`;
        }

        const followButtons = [
          { text: 'View Profile', url: profileUrl },
          { text: "I've Followed! ✅", payload: checkFollowPayload }
        ];
        await sendMessageToInstagram(platform, chatId, followText, '', userId, '', activeToken, followButtons, '', commentId);

        if (source === 'comment' && commentId) {
          const thanksReplies = ["Thanks for your comment! Check DMs! 👇", "Thanks! I've sent you the info in your DMs! 👇", "I've sent the details to your inbox! Thanks for reaching out! ✅", "Check your DMs! I just sent it over. Thanks! ✅"];
          let publicGated = match.publicReplyText || thanksReplies[Math.floor(Math.random() * thanksReplies.length)];
          await sendPublicComment(platform, commentId, publicGated, userId, activeToken);
        }

        await Contact.findOneAndUpdate(contactQuery, { pendingCampaignId: match._id, lastActive: new Date() }, { upsert: true });
        return { gated: true };
      }
    }

    if (match.openingMessage && match.openingMessageText) {
      const btnText = match.openingMessageButton || "Click to Continue 👇";
      const payload = `CAMP_${match._id}`;

      if (source === 'comment' && commentId) {
        let replyText = match.publicReplyText || `Check your DMs! 👇 I've sent you the info.`;
        await sendPublicComment(platform, commentId, replyText, userId, activeToken).catch(e => console.error(e));
      }

      const openingSent = await sendMessageToInstagram(platform, chatId, match.openingMessageText, '', userId, btnText, activeToken, [], payload, commentId);
      if (openingSent) {
        const queryForUpsert = { chatId, userId };
        if (workspaceId) queryForUpsert.workspaceId = workspaceId;
        await Contact.findOneAndUpdate(queryForUpsert, { pendingCampaignId: `OPENING:${match._id}`, lastActive: new Date() }, { upsert: true });
        return { opening_message_sent: true };
      }
    }

    let finalResponse = match.response;
    if (match.isAI) {
      try {
        const { default: Message } = await import('../../models/Message.js');
        const recentMessages = await Message.find({ chatId, userId }).sort({ timestamp: -1 }).limit(10);
        const historyStr = recentMessages.reverse().map(m => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');
        
        let aiPrompt = text;
        if (match.name === 'Universal Trigger - AI Flow' || match.response.includes('automated workflow')) {
           aiPrompt = `System Instructions: ${match.response}\n\nRecent Conversation History:\n${historyStr}\n\nCurrent User Message: "${text}"`;
        } else {
           aiPrompt = `System Instructions: Use the following prompt as context: ${match.response}\n\nRecent Conversation:\n${historyStr}\n\nUser: ${text}`;
        }
        
        const generated = await generateAIResponse(userId, aiPrompt, workspaceId);
        if (generated) finalResponse = generated;
      } catch (aiErr) {
        console.error("AI Flow Gen Error:", aiErr);
      }
    }
    const outboundButtons = match.collectEmail ? [] : match.buttons;
    const outboundBtnText = match.collectEmail ? '' : match.buttonText;
    const dmPromise = sendMessageToInstagram(platform, chatId, finalResponse, match.mediaUrl || match.videoUrl || match.linkUrl, userId, outboundBtnText, activeToken, outboundButtons, '', commentId);

    let commentPromise = Promise.resolve(true);
    if (source === 'comment' && commentId) {
      const thanksReplies = ["Thanks for your comment! Check DMs! 👇", "Thanks! I've sent you the info in your DMs! 👇", "I've sent the details to your inbox! Thanks for reaching out! ✅", "Check your DMs! I just sent it over. Thanks! ✅"];
      let replyText = match.publicReplyText || thanksReplies[Math.floor(Math.random() * thanksReplies.length)];
      commentPromise = sendPublicComment(platform, commentId, replyText, userId, activeToken);
    }

    const [sent, commentResult] = await Promise.all([dmPromise, commentPromise]);
    const commentSent = commentResult?.success !== false; // handle both boolean (true from older code) and object {success: false}

    if (!commentSent && source === 'comment') {
      console.error(`⚠️ PUBLIC COMMENT FAILED for ${chatId}. Reason:`, commentResult?.error);
    }

    if (sent) {
      const autoReply = new Message({
        userId: userId,
        workspaceId: workspaceId,
        chatId: chatId || 'default', sender: 'AI Agent', text: finalResponse, type: 'sent', platform, isAI: true, campaignId: match._id, timestamp: new Date(),
        metadata: { publicCommentSent: commentSent, publicCommentError: commentResult?.error } // Save status for debugging in DB!
      });
      
      await Promise.all([
        autoReply.save().catch(dbErr => console.error("⚠️ Failed to save campaign message to DB:", dbErr.message)),
        Campaign.findByIdAndUpdate(match._id, { $inc: { dmsSent: 1 } }).catch(dbErr => console.error("⚠️ Failed to increment dmsSent:", dbErr.message)),
        match.collectEmail
          ? Contact.findOneAndUpdate(
              contactQuery,
              {
                pendingCampaignId: `EMAIL_WAIT:${match._id}:0`,
                platform: platform || 'instagram',
                lastActive: new Date(),
                $setOnInsert: { userId, name: chatId, tags: [], notes: '', totalMessages: 1 }
              },
              { upsert: true }
            ).catch(dbErr => console.error("⚠️ Failed to set EMAIL_WAIT state:", dbErr.message))
          : Promise.resolve()
      ]);

      sharedUids.forEach(uid => {
        io.to(uid).emit('new_message', autoReply);
      });
      console.log(`🚀 REPLY DISPATCHED to ${chatId}`);
      return { reply: autoReply };
    } else {
      console.error(`❌ DISPATCH FAIL: metaApi.js could not send the message to ${chatId}`);
      return { error: 'dispatch_failed' };
    }
  }

  const isAiEnabledForPlatform = platform === 'whatsapp'; // Enabled for WhatsApp based on user request

  if (isAiEnabledForPlatform) {
    console.log(`😴 NO KEYWORD MATCH: Falling back to AI Studio...`);
    try {
      const aiResponse = await generateAIResponse(userId, text, workspaceId);

      if (aiResponse) {
        const sent = await sendMessageToInstagram(platform, chatId, aiResponse, '', userId, '', null, [], '', commentId);

        if (sent) {
          try {
            const autoReply = new Message({
              userId: userId,
              workspaceId: workspaceId,
              chatId: chatId || 'default',
              sender: 'AI Agent',
              text: aiResponse,
              type: 'sent',
              platform,
              isAI: true,
              timestamp: new Date()
            });
            await autoReply.save();
            const sharedUids = getSharedUserIdsSync(userId, workspaceId);
            sharedUids.forEach(uid => {
              io.to(uid).emit('new_message', autoReply);
            });
          } catch (dbErr) {
            console.error("⚠️ Failed to save AI response to DB:", dbErr.message);
          }
          console.log(`🤖 AI FALLBACK SUCCESS: Sent AI response to ${chatId}`);
          return { ai_reply: aiResponse };
        }
      }
    } catch (aiErr) {
      console.error("🔥 AI Fallback failed:", aiErr);
    }
  } else {
    console.log(`😴 NO KEYWORD MATCH: AI Studio is disabled for user ${userId}.`);
  }

  return { skipped: true, reason: 'no keywords matched and AI failed' };
}