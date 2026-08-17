import { NextRequest, NextResponse } from "next/server";

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://127.0.0.1:5001";

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { connectionId, pastedMessage } = body;

    if (!pastedMessage || typeof pastedMessage !== "string" || !pastedMessage.trim()) {
      return NextResponse.json(
        { error: "Pasted message is required" },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch(`${RAG_SERVICE_URL}/suggest-reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, connectionId, pastedMessage }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return NextResponse.json(
          { error: "RAG service failed to generate reply suggestion." },
          { status: response.status }
        );
      }

      const data = await response.json();
      return NextResponse.json(data);
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      console.warn("[SUGGEST REPLY PROXY WARN] RAG service unavailable:", fetchErr.message);

      return NextResponse.json({
        reply: "Thanks for reaching out! I appreciate your message and would love to catch up soon. Let me know when you have time for a quick call!",
        unavailable: true,
      });
    }
  } catch (error) {
    console.error("Suggest reply route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
