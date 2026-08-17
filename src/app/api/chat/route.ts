import { NextRequest, NextResponse } from "next/server";

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://127.0.0.1:5001";

export async function POST(request: NextRequest) {
  const startTime = performance.now();

  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { message } = body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "Message content is required" },
        { status: 400 }
      );
    }

    // Call RAG Service over internal HTTP network with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(`${RAG_SERVICE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, message }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        console.warn("[RAG PROXY WARN] Service returned non-200:", response.status, errorText);
        return NextResponse.json(
          {
            error: "RAG chat service is currently unavailable.",
            unavailable: true,
            answer: "The RAG chat service is currently offline or undergoing maintenance. Your connection data is safe and will be searchable once the service reconnects.",
            sources: [],
          },
          { status: 200 }
        );
      }

      const data = await response.json();
      const durationMs = (performance.now() - startTime).toFixed(2);
      console.log(`[PERF LOG] POST /api/chat - 200 OK - ${durationMs}ms`);

      return NextResponse.json(data);
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      const isTimeout = fetchErr.name === "AbortError";
      console.warn(`[RAG PROXY WARN] RAG service call failed (${isTimeout ? "Timeout" : "Connection Refused"}):`, fetchErr.message);

      // Graceful degradation response
      return NextResponse.json(
        {
          error: isTimeout
            ? "RAG Chat service request timed out. Please try again."
            : "RAG Chat service is currently unavailable.",
          unavailable: true,
          answer: "The RAG chat service is currently offline or undergoing maintenance. Your connection data is safe and will be searchable once the service reconnects.",
          sources: [],
        },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("Chat proxy route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
