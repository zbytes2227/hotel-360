// utils/rateLimiter.js
import { LRUCache } from 'lru-cache'


const rateLimitOptions = {
  max: 10, // Max 10 requests
  ttl: 1000 * 60 * 5, // Per 5 minutes
};

const tokenCache = new LRUCache(rateLimitOptions);

export default function rateLimit(req, res) {
  const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;

  const tokenCount = tokenCache.get(ip) || 0;

  if (tokenCount >= 10) {
    res.status(429).json({ success: false, msg: 'Too many login attempts. Try again later.' });
    return Promise.reject();
  }

  tokenCache.set(ip, tokenCount + 1);
  return Promise.resolve();
}
