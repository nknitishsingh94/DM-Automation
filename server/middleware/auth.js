import jwt from 'jsonwebtoken';
import Workspace from '../models/Workspace.js';
import ApiKey from '../models/ApiKey.js';
import { convertObjectIDToUUID } from '../utils/supabase.js';

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_insta_agent_key_123';
if (!process.env.JWT_SECRET) {
  console.warn('⚠️ JWT_SECRET not set in env, using fallback key.');
}

// High-concurrency bounded TTL caches to eliminate repeated Supabase queries per request
const WORKSPACE_CACHE_TTL_MS = 5 * 60 * 1000;
const API_KEY_CACHE_TTL_MS = 2 * 60 * 1000;
const MAX_WORKSPACE_CACHE = 5000;
const MAX_API_KEY_CACHE = 1000;

const workspaceCache = new Map();
const workspaceInFlight = new Map();
const apiKeyCache = new Map();

const setBoundedCache = (cache, maxSize, key, value, ttlMs) => {
  if (cache.size >= maxSize && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
};

const getBoundedCache = (cache, key) => {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
};

export const invalidateWorkspaceCache = (userId) => {
  if (!userId) return;
  const uuidPrefix = `${convertObjectIDToUUID(userId)}:`;
  for (const key of workspaceCache.keys()) {
    if (key.startsWith(uuidPrefix)) {
      workspaceCache.delete(key);
    }
  }
};

const resolveWorkspaceId = async (uuidUserId, rawWorkspaceId) => {
  const uuidWorkspaceId = rawWorkspaceId ? convertObjectIDToUUID(rawWorkspaceId) : 'default';
  const cacheKey = `${uuidUserId}:${uuidWorkspaceId}`;

  const cached = getBoundedCache(workspaceCache, cacheKey);
  if (cached !== undefined) return cached;

  if (workspaceInFlight.has(cacheKey)) {
    return workspaceInFlight.get(cacheKey);
  }

  const lookupPromise = (async () => {
    let activeWorkspace = null;
    if (rawWorkspaceId) {
      activeWorkspace = await Workspace.findOne({ id: uuidWorkspaceId, userId: uuidUserId });
    }
    if (!activeWorkspace) {
      activeWorkspace = await Workspace.findOne({ userId: uuidUserId });
    }
    if (!activeWorkspace) {
      activeWorkspace = await Workspace.create({
        userId: uuidUserId,
        name: 'Default Workspace'
      });
      console.log(`Created Default Workspace ${activeWorkspace.id} for user ${uuidUserId}`);
    }
    const resolvedId = activeWorkspace?.id || null;
    setBoundedCache(workspaceCache, MAX_WORKSPACE_CACHE, cacheKey, resolvedId, WORKSPACE_CACHE_TTL_MS);
    return resolvedId;
  })().finally(() => {
    workspaceInFlight.delete(cacheKey);
  });

  workspaceInFlight.set(cacheKey, lookupPromise);
  return lookupPromise;
};

const verifyToken = async (req, res, next) => {
  let token = req.headers.authorization?.split(' ')[1];
  
  if (!token && req.query.token) {
    token = req.query.token;
  }
  
  if (!token) {
    return res.status(403).json({ message: 'No token provided' });
  }

  try {
    let decodedUserId = null;

    if (token.startsWith('sk_live_')) {
      // Validate API Key (cached briefly to absorb high RPS bursts)
      let cachedUserId = getBoundedCache(apiKeyCache, token);
      if (cachedUserId === undefined) {
        const keyRecord = await ApiKey.findOne({ key: token, active: true });
        if (!keyRecord) {
          return res.status(401).json({ message: 'Invalid or revoked API Key' });
        }
        cachedUserId = keyRecord.user_id;
        setBoundedCache(apiKeyCache, MAX_API_KEY_CACHE, token, cachedUserId, API_KEY_CACHE_TTL_MS);
      }
      decodedUserId = cachedUserId;
      req.user = { userId: decodedUserId };
    } else {
      // Validate JWT Token
      const decoded = jwt.verify(token, JWT_SECRET);
      if (!decoded.userId) {
         return res.status(401).json({ message: 'Invalid token payload' });
      }
      decodedUserId = decoded.userId;
      req.user = decoded;
    }
    
    const workspaceId = req.headers['x-workspace-id'] || req.query.workspaceId;
    const uuidUserId = convertObjectIDToUUID(decodedUserId);
    
    try {
      req.workspaceId = await resolveWorkspaceId(uuidUserId, workspaceId);
    } catch (dbErr) {
      console.warn("⚠️ Workspaces table does not exist or database error. Falling back to default mode:", dbErr.message);
      req.workspaceId = null;
    }
    
    next();
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      console.error("Authentication Failed:", err.message);
    }
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

export default verifyToken;

