import type {NextFunction, Request, Response} from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
}) {
  const buckets = new Map<string, Bucket>();

  return (req: Request & {authUser?: {id: string}}, res: Response, next: NextFunction) => {
    const now = Date.now();
    const identity = req.authUser?.id || req.ip || 'unknown';
    const key = `${options.keyPrefix}:${identity}`;

    // Periodic lazy cleanup to bound memory usage
    if (buckets.size > 5000) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, {count: 1, resetAt: now + options.windowMs});
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Rate limit exceeded. Please wait briefly before retrying.',
        code: 'RATE_LIMITED',
        retryAfterSec,
      });
      return;
    }

    next();
  };
}
