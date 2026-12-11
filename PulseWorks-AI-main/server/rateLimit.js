import { ApiError } from "./errors.js";

export function createUserRateLimiter({ limit, windowMs, now = Date.now }) {
  const requestsByUser = new Map();
  let nextCleanupAt = 0;

  return (req, res, next) => {
    const userId = req.user?._id?.toString();
    if (!userId) return next(new ApiError(401, "UNAUTHENTICATED", "Sign in to continue."));

    const currentTime = now();
    if (currentTime >= nextCleanupAt) {
      for (const [id, entry] of requestsByUser) {
        if (entry.resetAt <= currentTime) requestsByUser.delete(id);
      }
      nextCleanupAt = currentTime + windowMs;
    }
    const current = requestsByUser.get(userId);
    if (!current || current.resetAt <= currentTime) {
      requestsByUser.set(userId, { count: 1, resetAt: currentTime + windowMs });
      return next();
    }

    if (current.count >= limit) {
      res.set("Retry-After", String(Math.ceil((current.resetAt - currentTime) / 1000)));
      return next(new ApiError(429, "RATE_LIMITED", "Too many summary requests. Please try again later."));
    }

    current.count += 1;
    return next();
  };
}
