import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://127.0.0.1:5001";
const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || "http://127.0.0.1:5002";

export async function GET(_request: NextRequest) {
  let dbStatus = "unhealthy";
  let ragStatus = "unreachable";
  let analyticsStatus = "unreachable";

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = "healthy";
  } catch (err) {
    dbStatus = "error";
  }

  try {
    const ragRes = await fetch(`${RAG_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (ragRes.ok) {
      const data = await ragRes.json();
      ragStatus = data.status || "healthy";
    }
  } catch (err) {
    ragStatus = "offline";
  }

  try {
    const analyticsRes = await fetch(`${ANALYTICS_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (analyticsRes.ok) {
      const data = await analyticsRes.json();
      analyticsStatus = data.status || "healthy";
    }
  } catch (err) {
    analyticsStatus = "offline";
  }

  const isHealthy = dbStatus === "healthy" && ragStatus === "healthy" && analyticsStatus === "healthy";

  return NextResponse.json({
    status: isHealthy ? "healthy" : "degraded",
    architecture: "service-oriented split with shared database",
    timestamp: new Date().toISOString(),
    services: {
      coreApp: { status: dbStatus === "healthy" ? "healthy" : "degraded", database: dbStatus },
      ragChatService: { status: ragStatus, url: RAG_SERVICE_URL },
      analyticsService: { status: analyticsStatus, url: ANALYTICS_SERVICE_URL },
    },
  });
}
