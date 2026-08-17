import { NextRequest, NextResponse } from "next/server";

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://127.0.0.1:5001";

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { connectionId, rawTranscript } = body;

    const res = await fetch(`${RAG_SERVICE_URL}/copilot/import-chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, connectionId, rawTranscript }),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error("[IMPORT CHAT PROXY ERROR]", err);
    return NextResponse.json({ error: "Import chat proxy failed", details: err.message }, { status: 500 });
  }
}
