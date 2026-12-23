import axios from 'axios';
import OpenAI from 'openai';
import Contact from '../models/Contact.js';
import Message from '../models/Message.js';
import { hideComment, deleteComment } from './metaApi.js';

const DEFAULT_CATEGORIES = ['negative', 'toxic', 'spam', 'links'];

const SPAM_URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+|\b[a-z0-9-]+\.(?:com|net|org|io|co|xyz|top|click|site|online|info|link|vip|club|ru|tk|ly)\b\/?)/i;

const SPAM_PATTERNS = [
  { regex: /\b(check (?:my|out my) (?:bio|profile|page|link|story)|link in (?:my )?bio|dm me for|message me on|reach out on telegram|whatsapp me|telegram me)\b/i, reason: 'Suspicious promotional or redirect spam phrase', category: 'spam' },
  { regex: /\b(whatsapp\s*\+?\d|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/|linktr\.ee\/)\b/i, reason: 'External messaging or shortened redirect link', category: 'links' },
  { regex: /\b(crypto\s*(?:giveaway|Signal|pump|profit|recover)|forex\s*(?:trader|mentor|signal)|guaranteed\s*(?:profit|returns)|10x\s*returns|binary\s*options|earn\s*\$\d+|make\s*\$\d+|free\s*followers|buy\s*followers|followers\s*boost|sugar\s*(?:daddy|mommy))\b/i, reason: 'Financial, crypto, or engagement spam pattern', category: 'spam' },
  { regex: /\b(follow for follow|f4f|l4l|sub4sub|promote it on|collab dm)\b/i, reason: 'Engagement farming spam comment', category: 'spam' }
];

const TOXIC_PATTERNS = [
  { regex: /\b(fuck(?:ing|ed|er|off)?|bitch(?:es)?|asshole|bastard|motherfucker|mf|slut|whore|cunt|dick(?:head)?|cock|pussy|bullshit|shit(?:ty)?|crap|dumbass|jackass|retard(?:ed)?|moron|idiot(?:ic)?|imbecile|loser|clown)\b/i, reason: 'Profanity or abusive insult detected', category: 'toxic', severity: 'high' },
  { regex: /\b(kill yourself|kys|go die|drop dead|hope you die|stfu|shut the hell up|shut up|get lost|pathetic loser)\b/i, reason: 'Harassment or hostile attack detected', category: 'toxic', severity: 'high' },
  { regex: /\b(chutiya|madarchod|behenchod|bc|mc|harami|kamina|kamine|gandu|bhosdike|bsdk|bakwas|bkwas|ghatiya|fudu|chhapri|lutera|dhokha|dhokebaaz|farzi|nakli|chor)\b/i, reason: 'Toxic abuse or negative Hinglish slur detected', category: 'toxic', severity: 'high' }
];

const NEGATIVE_HIGH_PATTERNS = [
  { regex: /\b(total scam|complete scam|big scam|scammer|scammers|fraud(?:ulent)?|phishing|malware|virus|report this account|fake account|fake product|con artist|ponzi|rug ?pull)\b/i, reason: 'Scam or fraud accusation detected', category: 'negative', severity: 'high' },
  { regex: /\b(waste of money|worst (?:page|product|service|experience|quality|app)|do not buy|don'?t buy|never buy|total trash|complete garbage|ripoff|rip off|broken piece of)\b/i, reason: 'Hostile negative claim detected', category: 'negative', severity: 'medium' }
];

const NEGATIVE_MILD_PATTERNS = [
  { regex: /\b(stupid|terrible|horrible|disgusting|awful|useless|worthless|cringe|boring|clickbait|overpriced|cheap quality|low quality|disappointed|unfollow(?:ed|ing)?|nonsense|rubbish)\b/i, reason: 'Negative sentiment keyword detected', category: 'negative', severity: 'low' }
];

const POSITIVE_SLANG_WHITELIST = [
  /\b(sick edit|this is sick|so sick|insane edit|crazy good|dead ?😂|dying ?😂|kill(?:ed|ing) it|slay(?:ed|ing)?|fire|lit|love this|amazing|awesome|helpful|price\??|how much|send link)\b/i
];

const parseKeywordList = (input) => {
  if (Array.isArray(input)) {
    return input.map((k) => String(k || '').trim().toLowerCase()).filter(Boolean);
  }
  if (typeof input === 'string') {
    return input.split(/[\n,]+/).map((k) => k.trim().toLowerCase()).filter(Boolean);
  }
  return [];
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchKeywordPhrase = (lowerText, phrase) => {
  if (!phrase) return false;
  const trimmed = phrase.trim();
  if (!trimmed) return false;
  // Multi-word or symbol phrases can match via boundary or substring, single short words use word boundaries
  if (/^[a-z0-9_]+$/i.test(trimmed)) {
    return new RegExp(`\\b${escapeRegex(trimmed)}\\b`, 'i').test(lowerText);
  }
  return lowerText.includes(trimmed);
};

const normalizeModerationConfig = (config = {}) => {
  const sensitivity = ['strict', 'balanced', 'lenient'].includes(String(config.sensitivity || '').toLowerCase())
    ? String(config.sensitivity).toLowerCase()
    : 'balanced';

  const filterCategories = Array.isArray(config.filterCategories) && config.filterCategories.length > 0
    ? config.filterCategories.map((c) => String(c).toLowerCase())
    : [...DEFAULT_CATEGORIES];

  return {
    sensitivity,
    filterCategories,
    blockedKeywords: parseKeywordList(config.blockedKeywords),
    allowKeywords: parseKeywordList(config.allowKeywords),
    useAiFilter: config.useAiFilter !== false,
    moderationAction: config.moderationAction === 'delete' || config.action === 'delete_comment' ? 'delete' : 'hide',
    tagSpammer: config.tagSpammer !== false,
    tagValue: (config.tagValue || 'Spam / Negative').trim(),
    muteOffender: Boolean(config.muteOffender)
  };
};

const parseJsonObject = (rawText = '') => {
  if (!rawText || typeof rawText !== 'string') return null;
  const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

const classifyCommentWithAI = async (commentText, config) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!geminiKey && !groqKey && !openaiKey) {
    return null;
  }

  const sensitivityHint =
    config.sensitivity === 'strict'
      ? 'Be strict: also flag mild negativity, sarcasm, insults, complaints, or suspicious promo.'
      : config.sensitivity === 'lenient'
        ? 'Be lenient: ONLY flag clear abuse, hate speech, profanity, explicit scams, or spam links.'
        : 'Be balanced: flag clear toxic/abusive comments, hostile negativity, scams, and spam while sparing constructive questions and positive slang.';

  const systemPrompt = `You are a real-time Instagram & Facebook comment moderation classifier.
${sensitivityHint}
Active moderation categories: ${config.filterCategories.join(', ')}.
IMPORTANT:
- Do NOT flag positive internet slang (e.g. "this is sick 🔥", "dead 😂", "killing it", "insane reel").
- Do NOT flag genuine buyer questions (e.g. "price?", "link please", "how much?", "details?").
Respond ONLY with valid minified JSON:
{"sentiment":"positive|neutral|negative","category":"safe|negative|toxic|spam|links","shouldHide":boolean,"confidence":number,"reason":"short 5-10 word explanation"}`;

  const userPrompt = `Comment: "${commentText.slice(0, 500)}"`;

  try {
    if (geminiKey) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey.trim()}`;
      const res = await axios.post(
        url,
        {
          contents: [{ parts: [{ text: `${systemPrompt}\n${userPrompt}` }] }],
          generationConfig: { temperature: 0.1, maxOutputTokens: 140 }
        },
        { timeout: 4000 }
      );
      const raw = res.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const parsed = parseJsonObject(raw);
      if (parsed) return parsed;
    }

    if (groqKey) {
      const groq = new OpenAI({ apiKey: groqKey.trim(), baseURL: 'https://api.groq.com/openai/v1', timeout: 4000 });
      const res = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        max_tokens: 140
      });
      const parsed = parseJsonObject(res.choices?.[0]?.message?.content);
      if (parsed) return parsed;
    }

    if (openaiKey) {
      const openai = new OpenAI({ apiKey: openaiKey.trim(), timeout: 4000 });
      const res = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.1,
        max_tokens: 140
      });
      const parsed = parseJsonObject(res.choices?.[0]?.message?.content);
      if (parsed) return parsed;
    }
  } catch (err) {
    console.warn('⚠️ [Moderation AI] AI classifier fallback triggered:', err.message);
  }

  return null;
};

/**
 * Evaluates a comment using fast instant filters + optional AI sentiment/toxicity classifier.
 */
export const evaluateCommentModeration = async (commentText = '', rawConfig = {}, options = {}) => {
  const text = typeof commentText === 'string' ? commentText.trim() : '';
  const cfg = normalizeModerationConfig(rawConfig);

  if (!text) {
    return { shouldHide: false, sentiment: 'neutral', category: 'safe', severity: 'none', confidence: 1, reason: 'Empty comment', method: 'rule' };
  }

  const lowerText = text.toLowerCase();
  const hasLinksFilter = cfg.filterCategories.includes('links') || cfg.filterCategories.includes('spam');
  const hasSpamFilter = cfg.filterCategories.includes('spam');
  const hasToxicFilter = cfg.filterCategories.includes('toxic');
  const hasNegativeFilter = cfg.filterCategories.includes('negative');

  // 1. Custom Blocked Keywords (always enforced if configured)
  for (const kw of cfg.blockedKeywords) {
    if (matchKeywordPhrase(lowerText, kw)) {
      return {
        shouldHide: true,
        sentiment: 'negative',
        category: 'blocked_keyword',
        severity: 'high',
        confidence: 0.98,
        reason: `Matched blocked keyword: "${kw}"`,
        method: 'keyword'
      };
    }
  }

  // 2. Hard URL / Spam Link Detection
  if (hasLinksFilter && SPAM_URL_REGEX.test(text)) {
    return {
      shouldHide: true,
      sentiment: 'negative',
      category: 'links',
      severity: 'high',
      confidence: 0.96,
      reason: 'Contains external URL or promotional domain link',
      method: 'heuristic'
    };
  }

  // 3. Severe Toxic Profanity & Harassment (never bypassed by allowlist)
  if (hasToxicFilter) {
    for (const rule of TOXIC_PATTERNS) {
      if (rule.regex.test(lowerText)) {
        return {
          shouldHide: true,
          sentiment: 'negative',
          category: rule.category,
          severity: rule.severity,
          confidence: 0.95,
          reason: rule.reason,
          method: 'heuristic'
        };
      }
    }
  }

  // 4. Custom Safe Allowlist Check (prevents hiding false positives on positive phrases/slang)
  for (const safePhrase of cfg.allowKeywords) {
    if (matchKeywordPhrase(lowerText, safePhrase)) {
      return {
        shouldHide: false,
        sentiment: 'positive',
        category: 'safe',
        severity: 'none',
        confidence: 0.92,
        reason: `Matched safe allowlist phrase: "${safePhrase}"`,
        method: 'allowlist'
      };
    }
  }

  // 5. Spam Phrase & Pattern Detection
  if (hasSpamFilter) {
    for (const rule of SPAM_PATTERNS) {
      if (rule.regex.test(lowerText)) {
        return {
          shouldHide: true,
          sentiment: 'negative',
          category: rule.category,
          severity: 'high',
          confidence: 0.92,
          reason: rule.reason,
          method: 'heuristic'
        };
      }
    }

    const mentionsCount = (text.match(/@[a-zA-Z0-9._]+/g) || []).length;
    if (mentionsCount >= 4) {
      return {
        shouldHide: true,
        sentiment: 'negative',
        category: 'spam',
        severity: 'medium',
        confidence: 0.85,
        reason: `Excessive tag spam (${mentionsCount} mentions)`,
        method: 'heuristic'
      };
    }
  }

  // 6. High-Severity Negative / Scam Accusation Patterns
  if (hasNegativeFilter) {
    for (const rule of NEGATIVE_HIGH_PATTERNS) {
      if (rule.regex.test(lowerText)) {
        return {
          shouldHide: true,
          sentiment: 'negative',
          category: rule.category,
          severity: rule.severity,
          confidence: 0.9,
          reason: rule.reason,
          method: 'heuristic'
        };
      }
    }
  }

  // Positive slang protection before mild heuristics or AI
  const looksLikePositiveSlang = POSITIVE_SLANG_WHITELIST.some((rx) => rx.test(lowerText));
  if (looksLikePositiveSlang && cfg.sensitivity !== 'strict') {
    return {
      shouldHide: false,
      sentiment: 'positive',
      category: 'safe',
      severity: 'none',
      confidence: 0.9,
      reason: 'Positive expression or product inquiry',
      method: 'heuristic'
    };
  }

  // 7. Mild Negative Patterns (Balanced / Strict)
  if (hasNegativeFilter && cfg.sensitivity !== 'lenient') {
    for (const rule of NEGATIVE_MILD_PATTERNS) {
      if (rule.regex.test(lowerText)) {
        const shouldBlockMild = cfg.sensitivity === 'strict' || rule.severity !== 'low';
        if (shouldBlockMild) {
          return {
            shouldHide: true,
            sentiment: 'negative',
            category: rule.category,
            severity: rule.severity,
            confidence: cfg.sensitivity === 'strict' ? 0.84 : 0.72,
            reason: rule.reason,
            method: 'heuristic'
          };
        }
      }
    }
  }

  // 8. AI Semantic Sentiment & Spam Classifier
  if (cfg.useAiFilter && !options.skipAi) {
    const aiResult = await classifyCommentWithAI(text, cfg);
    if (aiResult) {
      const confidence = Math.max(0, Math.min(1, Number(aiResult.confidence) || 0.75));
      const aiCategory = String(aiResult.category || 'safe').toLowerCase();
      const threshold = cfg.sensitivity === 'strict' ? 0.55 : cfg.sensitivity === 'lenient' ? 0.85 : 0.70;
      const categoryEnabled =
        aiCategory === 'safe' ||
        cfg.filterCategories.includes(aiCategory) ||
        (aiCategory === 'links' && hasLinksFilter);

      const aiShouldHide = Boolean(aiResult.shouldHide) && categoryEnabled && confidence >= threshold;
      return {
        shouldHide: aiShouldHide,
        sentiment: aiResult.sentiment || (aiShouldHide ? 'negative' : 'neutral'),
        category: aiShouldHide ? aiCategory : 'safe',
        severity: aiShouldHide ? (confidence >= 0.85 ? 'high' : 'medium') : 'none',
        confidence,
        reason: aiResult.reason || (aiShouldHide ? `AI classified as ${aiCategory}` : 'AI verified comment is safe'),
        method: 'ai'
      };
    }
  }

  return {
    shouldHide: false,
    sentiment: 'neutral',
    category: 'safe',
    severity: 'none',
    confidence: 0.85,
    reason: 'No negative, toxic, or spam signals detected',
    method: 'heuristic'
  };
};

const parseFlowArray = (val) => {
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

export const isModerationFlow = (flow) => {
  if (!flow) return false;
  const nodes = parseFlowArray(flow.nodes);
  return nodes.some((n) => {
    if (n?.type === 'condition' && (n.data?.conditionType === 'ai_sentiment_moderation' || n.data?.useAiFilter === true)) {
      return true;
    }
    if (n?.type === 'action' && (n.data?.action === 'hide_comment' || n.data?.action === 'delete_comment')) {
      return true;
    }
    if (n?.data?.title === 'System Action' && String(n.data?.text || '').toLowerCase().includes('hide comment')) {
      return true;
    }
    return false;
  });
};

export const getModerationConfigFromFlow = (flow) => {
  const nodes = parseFlowArray(flow?.nodes);
  const triggerNode = nodes.find((n) => n?.type === 'trigger');
  const condNode = nodes.find(
    (n) => n?.type === 'condition' && (n.data?.conditionType === 'ai_sentiment_moderation' || n.data?.useAiFilter !== undefined || String(n.data?.condition || '').toLowerCase().includes('negative'))
  );
  const actionNode = nodes.find(
    (n) => n?.type === 'action' && (n.data?.action === 'hide_comment' || n.data?.action === 'delete_comment')
  );

  return {
    sensitivity: condNode?.data?.sensitivity || 'balanced',
    filterCategories: condNode?.data?.filterCategories || DEFAULT_CATEGORIES,
    blockedKeywords: condNode?.data?.blockedKeywords ?? 'fake, scam, fraud, spam, phishing, bot, trash, worst',
    allowKeywords: condNode?.data?.allowKeywords ?? 'love, fire, sick edit, price, info, link',
    useAiFilter: condNode?.data?.useAiFilter !== false,
    moderationAction: actionNode?.data?.action === 'delete_comment' ? 'delete' : 'hide',
    tagSpammer: actionNode?.data?.tagSpammer !== false,
    tagValue: actionNode?.data?.tagValue || 'Spam / Negative',
    muteOffender: Boolean(actionNode?.data?.muteOffender),
    triggerKeywords: triggerNode?.data?.keyword || flow?.triggerKeyword || '*'
  };
};

export const isModerationCampaign = (campaign) => {
  if (!campaign) return false;
  return Boolean(
    campaign.isCommentModeration === true ||
    campaign.triggerType === 'comment_moderation'
  );
};

export const moderateAndLogComment = async ({
  platform = 'instagram',
  commentId,
  mediaId = null,
  text,
  userId,
  workspaceId = null,
  chatId,
  senderName = '',
  activeToken = null,
  ruleId = null,
  ruleType = 'flow',
  ruleName = 'Hide Negative / Spam Comments',
  moderationConfig = {},
  sharedUids = null,
  io = null,
  preEvaluated = null
}) => {
  const cfg = normalizeModerationConfig(moderationConfig);
  const result = preEvaluated || (await evaluateCommentModeration(text, cfg));

  if (!result.shouldHide) {
    return { matched: true, hidden: false, result };
  }

  const action = cfg.moderationAction === 'delete' ? 'delete' : 'hide';
  const metaOutcome = action === 'delete'
    ? await deleteComment(platform, commentId, userId, activeToken)
    : await hideComment(platform, commentId, true, userId, activeToken);

  if (!metaOutcome.success) {
    console.warn(`⚠️ [Moderation] Meta API call returned failure for comment ${commentId}:`, metaOutcome.error);
  }

  const uidList = Array.isArray(sharedUids) && sharedUids.length > 0 ? sharedUids : [userId];
  if (cfg.tagSpammer && chatId) {
    try {
      const cQuery = { chatId, userId: uidList.length > 1 ? { $in: uidList } : uidList[0] };
      if (workspaceId) cQuery.workspaceId = workspaceId;

      const existing = await Contact.findOne(cQuery);
      const nextTags = Array.isArray(existing?.tags) ? [...existing.tags] : [];
      if (cfg.tagValue && !nextTags.includes(cfg.tagValue)) {
        nextTags.push(cfg.tagValue);
      }

      const updateFields = {
        tags: nextTags,
        platform: platform || 'instagram',
        lastActive: new Date()
      };
      if (cfg.muteOffender) {
        updateFields.isBotMuted = true;
      }

      if (existing) {
        await Contact.findByIdAndUpdate(existing.id || existing._id, updateFields);
      } else {
        await new Contact({
          userId,
          ...(workspaceId ? { workspaceId } : {}),
          chatId,
          name: senderName || chatId,
          tags: nextTags,
          notes: '',
          platform: platform || 'instagram',
          isBotMuted: Boolean(cfg.muteOffender),
          totalMessages: 1,
          lastActive: new Date()
        }).save();
      }
    } catch (contactErr) {
      console.warn('⚠️ [Moderation] Contact tagging failed (non-fatal):', contactErr.message);
    }
  }

  let savedLog = null;
  try {
    const logRecord = new Message({
      userId,
      ...(workspaceId ? { workspaceId } : {}),
      chatId: chatId || commentId || 'commenter',
      sender: senderName || chatId || 'Instagram User',
      text: text || '',
      type: 'moderated',
      platform: platform || 'instagram',
      isAI: result.method === 'ai',
      ...(ruleType === 'campaign' && ruleId ? { campaignId: ruleId } : {}),
      linkUrl: commentId || '',
      moderation: {
        commentId: commentId || '',
        mediaId: mediaId || '',
        category: result.category,
        severity: result.severity,
        sentiment: result.sentiment,
        reason: result.reason,
        confidence: result.confidence,
        method: result.method,
        action,
        status: !metaOutcome.success ? 'failed' : (action === 'delete' ? 'deleted' : 'hidden'),
        error: metaOutcome.error || null,
        simulated: Boolean(metaOutcome.simulated),
        ruleId: ruleId || null,
        ruleName: ruleName || 'AI Comment Shield',
        ruleType,
        senderName: senderName || chatId || 'Commenter'
      },
      timestamp: new Date()
    });
    await logRecord.save();
    savedLog = logRecord;
  } catch (logErr) {
    console.warn('⚠️ [Moderation] Failed to save moderation audit log:', logErr.message);
  }

  if (io && Array.isArray(uidList) && savedLog) {
    uidList.forEach((uid) => {
      io.to(uid).emit('comment_moderated', savedLog);
    });
  }

  console.log(`🛡️ [Moderation] ${action.toUpperCase()} comment ${commentId} (${platform}) [${result.category}] — ${result.reason}`);

  return {
    matched: true,
    hidden: metaOutcome.success !== false,
    action,
    result,
    metaOutcome,
    log: savedLog
  };
};
