import express, { Request, Response } from "express";
import cors from "cors";
import { PrismaClient } from "@prisma/client";
import Redis from "ioredis";

const app = express();
const port = parseInt(process.env.PORT || "5002", 10);
const prisma = new PrismaClient();

const redisHost = process.env.REDIS_HOST || "127.0.0.1";
const redisPort = parseInt(process.env.REDIS_PORT || "6379", 10);
const redis = new Redis({ host: redisHost, port: redisPort, maxRetriesPerRequest: 2, lazyConnect: true });

redis.connect().catch((err) => {
  console.warn("[ANALYTICS WARN] Redis connection failed (will run un-cached):", err.message);
});

app.use(cors());
app.use(express.json());

// ----------------------------------------------------
// Health Check Endpoint
// ----------------------------------------------------
app.get("/health", async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "healthy",
      service: "analytics-service",
      port,
      timestamp: new Date().toISOString(),
      database: "connected",
      cache: redis.status === "ready" ? "connected" : "disconnected",
    });
  } catch (err) {
    res.status(503).json({
      status: "unhealthy",
      service: "analytics-service",
      error: "Database connection failed",
    });
  }
});

// ----------------------------------------------------
// GET /analytics/:userId - Aggregate network metrics
// ----------------------------------------------------
app.get("/analytics/:userId", async (req: Request, res: Response): Promise<void> => {
  const startTime = performance.now();
  try {
    const userId = req.params.userId;
    const forceRefresh = req.query.forceRefresh === "true";

    if (!userId) {
      res.status(400).json({ error: "Missing required parameter 'userId'" });
      return;
    }

    const cacheKey = `analytics:cache:${userId}`;

    // Check Redis cache unless forceRefresh requested
    if (!forceRefresh && redis.status === "ready") {
      try {
        const cachedData = await redis.get(cacheKey);
        if (cachedData) {
          const durationMs = (performance.now() - startTime).toFixed(2);
          console.log(`[PERF LOG ANALYTICS] GET /analytics/${userId} - 200 OK (CACHE HIT) - ${durationMs}ms`);
          res.json({
            ...JSON.parse(cachedData),
            cached: true,
            queryTimeMs: durationMs,
          });
          return;
        }
      } catch (cacheErr) {
        console.warn("[ANALYTICS WARN] Redis get failed:", cacheErr);
      }
    }

    // Run aggregation queries against PostgreSQL database
    const totalConnections = await prisma.connection.count({
      where: { ownerUserId: userId },
    });

    if (totalConnections === 0) {
      const emptyResult = {
        totalConnections: 0,
        totalCompanies: 0,
        topCompanies: [],
        relationshipBreakdown: [],
        networkGrowth: [],
        staleTrends: { active: 0, quiet: 0, stale: 0, dormant: 0 },
        oldestConnectionDate: null,
        newestConnectionDate: null,
        cached: false,
      };
      res.json(emptyResult);
      return;
    }

    // 1. Top companies by connection count
    const topCompaniesRaw = await prisma.$queryRaw<Array<{ company: string; count: bigint }>>`
      SELECT company, COUNT(*)::bigint as count
      FROM connections
      WHERE "ownerUserId" = ${userId}
        AND company IS NOT NULL
        AND TRIM(company) != ''
      GROUP BY company
      ORDER BY count DESC
      LIMIT 10;
    `;

    const topCompanies = topCompaniesRaw.map((r) => ({
      company: r.company,
      count: Number(r.count),
    }));

    const totalCompaniesRaw = await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(DISTINCT company)::bigint as count
      FROM connections
      WHERE "ownerUserId" = ${userId}
        AND company IS NOT NULL
        AND TRIM(company) != '';
    `;
    const totalCompanies = Number(totalCompaniesRaw[0]?.count || 0);

    // 2. Relationship Type breakdown
    const relationshipRaw = await prisma.$queryRaw<Array<{ relationshipType: string; count: bigint }>>`
      SELECT "relationshipType", COUNT(*)::bigint as count
      FROM connections
      WHERE "ownerUserId" = ${userId}
      GROUP BY "relationshipType"
      ORDER BY count DESC;
    `;

    const relationshipBreakdown = relationshipRaw.map((r) => ({
      relationshipType: r.relationshipType,
      count: Number(r.count),
      percentage: parseFloat(((Number(r.count) / totalConnections) * 100).toFixed(1)),
    }));

    // 3. Network Growth Timeline over time (monthly aggregation using connectedOn)
    const growthRaw = await prisma.$queryRaw<Array<{ month: string; count: bigint }>>`
      SELECT TO_CHAR("connectedOn", 'YYYY-MM') as month, COUNT(*)::bigint as count
      FROM connections
      WHERE "ownerUserId" = ${userId}
        AND "connectedOn" IS NOT NULL
      GROUP BY month
      ORDER BY month ASC;
    `;

    let cumulative = 0;
    const networkGrowth = growthRaw
      .filter((r) => r.month !== null)
      .map((r) => {
        const added = Number(r.count);
        cumulative += added;
        return {
          month: r.month,
          added,
          cumulative,
        };
      });

    // 4. Stale connection trends based on lastInteractionAt or connectedOn
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const oneEightyDaysAgo = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
    const threeSixtyFiveDaysAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

    const activeCount = await prisma.connection.count({
      where: {
        ownerUserId: userId,
        lastInteractionAt: { gte: ninetyDaysAgo },
      },
    });

    const quietCount = await prisma.connection.count({
      where: {
        ownerUserId: userId,
        lastInteractionAt: { gte: oneEightyDaysAgo, lt: ninetyDaysAgo },
      },
    });

    const staleCount = await prisma.connection.count({
      where: {
        ownerUserId: userId,
        lastInteractionAt: { gte: threeSixtyFiveDaysAgo, lt: oneEightyDaysAgo },
      },
    });

    const dormantCount = await prisma.connection.count({
      where: {
        ownerUserId: userId,
        OR: [
          { lastInteractionAt: { lt: threeSixtyFiveDaysAgo } },
          { lastInteractionAt: null },
        ],
      },
    });

    // Oldest & newest connection dates
    const dateExtremes = await prisma.connection.aggregate({
      where: { ownerUserId: userId, connectedOn: { not: null } },
      _min: { connectedOn: true },
      _max: { connectedOn: true },
    });

    const result = {
      totalConnections,
      totalCompanies,
      topCompanies,
      relationshipBreakdown,
      networkGrowth,
      staleTrends: {
        active: activeCount,
        quiet: quietCount,
        stale: staleCount,
        dormant: dormantCount,
      },
      oldestConnectionDate: dateExtremes._min.connectedOn,
      newestConnectionDate: dateExtremes._max.connectedOn,
      cached: false,
    };

    // Store in Redis with 5-minute TTL (300 seconds)
    if (redis.status === "ready") {
      try {
        await redis.setex(cacheKey, 300, JSON.stringify(result));
      } catch (cacheErr) {
        console.warn("[ANALYTICS WARN] Redis setex failed:", cacheErr);
      }
    }

    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG ANALYTICS] GET /analytics/${userId} - 200 OK (DB MISS) - ${durationMs}ms`);

    res.json({
      ...result,
      queryTimeMs: durationMs,
    });
  } catch (err) {
    console.error("[ANALYTICS ERROR]", err);
    res.status(500).json({ error: "Analytics aggregation failed" });
  }
});

// Start Express server
app.listen(port, "0.0.0.0", () => {
  console.log(`[ANALYTICS SERVICE] Running on port ${port}`);
});
