import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const monthsParam = parseInt(searchParams.get("months") || "6", 10);
    const months = isNaN(monthsParam) || monthsParam < 1 ? 6 : monthsParam;

    const cutoffDate = new Date();
    cutoffDate.setMonth(cutoffDate.getMonth() - months);

    // Find connections where lastInteractionAt is null or older than cutoffDate
    // Also include connections connected before cutoffDate with no lastInteractionAt
    const staleConnections = await prisma.connection.findMany({
      where: {
        ownerUserId: userId,
        OR: [
          { lastInteractionAt: { lt: cutoffDate } },
          {
            lastInteractionAt: null,
            connectedOn: { lt: cutoffDate },
          },
          {
            lastInteractionAt: null,
            connectedOn: null,
            createdAt: { lt: cutoffDate },
          },
        ],
      },
      orderBy: [
        { lastInteractionAt: "asc" },
        { connectedOn: "asc" },
      ],
      take: 20,
    });

    const formatted = staleConnections.map((conn) => {
      const knownDate = conn.lastInteractionAt || conn.connectedOn;
      if (knownDate) {
        const diffMs = Date.now() - new Date(knownDate).getTime();
        const daysSinceInteraction = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
        return {
          ...conn,
          hasKnownDate: true,
          daysSinceInteraction,
          stalenessText: `${daysSinceInteraction}d inactive`,
        };
      } else {
        return {
          ...conn,
          hasKnownDate: false,
          daysSinceInteraction: null,
          stalenessText: "No interaction date recorded",
        };
      }
    });

    return NextResponse.json({
      staleMonths: months,
      count: formatted.length,
      connections: formatted,
    });
  } catch (error) {
    console.error("Stale connections error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
