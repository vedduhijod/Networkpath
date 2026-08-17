import { NextRequest, NextResponse } from "next/server";

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://127.0.0.1:5001";

export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const connectionId = searchParams.get("connectionId");

    if (!connectionId) {
      return NextResponse.json({ error: "connectionId query param is required" }, { status: 400 });
    }

    const res = await fetch(`${RAG_SERVICE_URL}/copilot/history/${connectionId}?userId=${userId}`);
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error("[COPILOT HISTORY PROXY ERROR]", err);
    return NextResponse.json({ error: "Copilot history proxy failed", details: err.message }, { status: 500 });
  }
}
