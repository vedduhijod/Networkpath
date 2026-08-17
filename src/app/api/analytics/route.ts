import { NextRequest, NextResponse } from "next/server";

const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || "http://127.0.0.1:5002";

export async function GET(request: NextRequest) {
  const startTime = performance.now();

  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get("forceRefresh") === "true";

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const targetUrl = `${ANALYTICS_SERVICE_URL}/analytics/${userId}${forceRefresh ? "?forceRefresh=true" : ""}`;
      const response = await fetch(targetUrl, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return NextResponse.json(
          {
            unavailable: true,
            message: "Analytics service returned an error.",
            totalConnections: 0,
            totalCompanies: 0,
            topCompanies: [],
            relationshipBreakdown: [],
            networkGrowth: [],
            staleTrends: { active: 0, quiet: 0, stale: 0, dormant: 0 },
          },
          { status: 200 }
        );
      }

      const data = await response.json();
      const durationMs = (performance.now() - startTime).toFixed(2);
      console.log(`[PERF LOG] GET /api/analytics - 200 OK - ${durationMs}ms`);

      return NextResponse.json(data);
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      console.warn("[ANALYTICS PROXY WARN] Analytics service offline:", fetchErr.message);

      // Graceful degradation response
      return NextResponse.json(
        {
          unavailable: true,
          message: "Analytics service is currently offline or unreachable. Core app functions remain active.",
          totalConnections: 0,
          totalCompanies: 0,
          topCompanies: [],
          relationshipBreakdown: [],
          networkGrowth: [],
          staleTrends: { active: 0, quiet: 0, stale: 0, dormant: 0 },
        },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("Analytics route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
