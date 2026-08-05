import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateReconnectTip } from "@/lib/ai/gemini";
import { z } from "zod";

const ReconnectSchema = z.object({
  connectionId: z.string().min(1, "Connection ID is required"),
});

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validation = ReconnectSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const { connectionId } = validation.data;

    const connection = await prisma.connection.findFirst({
      where: { id: connectionId, ownerUserId: userId },
    });

    if (!connection) {
      return NextResponse.json(
        { error: "Connection not found" },
        { status: 404 }
      );
    }

    const lastDate = connection.lastInteractionAt || connection.connectedOn || connection.createdAt;
    const diffMs = Date.now() - new Date(lastDate).getTime();
    const daysSinceLastInteraction = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    const tip = await generateReconnectTip({
      name: `${connection.firstName} ${connection.lastName}`,
      company: connection.company,
      position: connection.position,
      relationshipType: connection.relationshipType,
      notes: connection.notes,
      daysSinceLastInteraction,
    });

    // Cache tip in database
    await prisma.connection.update({
      where: { id: connectionId },
      data: { aiReconnectTip: tip },
    });

    return NextResponse.json({
      connectionId,
      tip,
    });
  } catch (error) {
    console.error("AI relationship reconnect error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
