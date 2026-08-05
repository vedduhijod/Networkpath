import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RelationshipType } from "@prisma/client";
import { invalidateGraphCache } from "@/lib/redis";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    // Verify ownership
    const connection = await prisma.connection.findFirst({
      where: { id, ownerUserId: userId },
    });

    if (!connection) {
      return NextResponse.json(
        { error: "Connection not found" },
        { status: 404 }
      );
    }

    // Build update data (only allow specific fields)
    const updateData: Record<string, unknown> = {};

    if (body.notes !== undefined) {
      updateData.notes = body.notes;
    }

    if (
      body.relationshipType &&
      Object.values(RelationshipType).includes(body.relationshipType)
    ) {
      updateData.relationshipType = body.relationshipType;
    }

    if (body.lastInteractionAt !== undefined) {
      updateData.lastInteractionAt = body.lastInteractionAt
        ? new Date(body.lastInteractionAt)
        : null;
    }

    const updated = await prisma.connection.update({
      where: { id },
      data: updateData,
    });

    // Invalidate cached network graph for user
    await invalidateGraphCache(userId);

    return NextResponse.json({ connection: updated });
  } catch (error) {
    console.error("Update connection error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
