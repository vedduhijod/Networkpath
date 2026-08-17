import Redis from "ioredis";

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

export const redis =
  globalForRedis.redis ??
  new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      // Exponential backoff up to 2s, stop retrying aggressively if server isn't up
      if (times > 3) {
        return null; // Stop retrying automatically
      }
      return Math.min(times * 200, 2000);
    },
    lazyConnect: false,
  });

let isRedisConnected = true;

redis.on("error", (err) => {
  if (isRedisConnected) {
    console.warn("[REDIS WARN] Connection issue:", err.message);
    isRedisConnected = false;
  }
});

redis.on("connect", () => {
  isRedisConnected = true;
});

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

const GRAPH_CACHE_PREFIX = "graph:";
const DEFAULT_GRAPH_TTL_SECONDS = 600; // 10 minutes

/**
 * Retrieves cached Network Graph data for a given user ID.
 * Returns null on cache miss or Redis connection failure.
 */
export async function getGraphCache<T = unknown>(userId: string): Promise<T | null> {
  try {
    const cachedData = await redis.get(`${GRAPH_CACHE_PREFIX}${userId}`);
    if (!cachedData) return null;
    return JSON.parse(cachedData) as T;
  } catch (error) {
    console.warn("[REDIS WARN] Failed to get graph cache:", error);
    return null;
  }
}

/**
 * Caches Network Graph data for a given user ID with a specified TTL (in seconds).
 */
export async function setGraphCache(
  userId: string,
  data: unknown,
  ttlSeconds: number = DEFAULT_GRAPH_TTL_SECONDS
): Promise<boolean> {
  try {
    const serialized = JSON.stringify(data);
    await redis.set(`${GRAPH_CACHE_PREFIX}${userId}`, serialized, "EX", ttlSeconds);
    return true;
  } catch (error) {
    console.warn("[REDIS WARN] Failed to set graph cache:", error);
    return false;
  }
}

/**
 * Invalidates the cached Network Graph data for a given user ID.
 */
export async function invalidateGraphCache(userId: string): Promise<boolean> {
  try {
    await redis.del(`${GRAPH_CACHE_PREFIX}${userId}`);
    return true;
  } catch (error) {
    console.warn("[REDIS WARN] Failed to invalidate graph cache:", error);
    return false;
  }
}

const ANALYTICS_CACHE_PREFIX = "analytics:";

/**
 * Invalidates the cached Analytics data for a given user ID.
 */
export async function invalidateAnalyticsCache(userId: string): Promise<boolean> {
  try {
    await redis.del(`${ANALYTICS_CACHE_PREFIX}${userId}`);
    return true;
  } catch (error) {
    console.warn("[REDIS WARN] Failed to invalidate analytics cache:", error);
    return false;
  }
}
