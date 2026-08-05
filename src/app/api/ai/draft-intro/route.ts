import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateIntroDraft } from "@/lib/ai/gemini";
import { z } from "zod";

const DraftIntroSchema = z.object({
  introRequestId: z.string().optional(),
  bridgeConnectionId: z.string().min(1, "Bridge connection is required"),
  targetName: z.string().min(1, "Target name is required"),
  targetCompany: z.string().min(1, "Target company is required"),
  targetPosition: z.string().optional().nullable(),
  contextNotes: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validation = DraftIntroSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const {
      introRequestId,
      bridgeConnectionId,
      targetName,
      targetCompany,
      targetPosition,
      contextNotes,
    } = validation.data;

    // Verify bridge connection belongs to user
    const bridge = await prisma.connection.findFirst({
      where: { id: bridgeConnectionId, ownerUserId: userId },
    });

    if (!bridge) {
      return NextResponse.json(
        { error: "Bridge connection not found" },
        { status: 404 }
      );
    }

    // Call server-side Gemini draft generator
    const draftMessage = await generateIntroDraft({
      bridgeName: `${bridge.firstName} ${bridge.lastName}`,
      bridgeCompany: bridge.company,
      bridgePosition: bridge.position,
      bridgeRelationship: bridge.relationshipType,
      bridgeNotes: bridge.notes,
      targetName,
      targetCompany,
      targetPosition,
      contextNotes,
    });

    // If introRequestId is provided, save draft in DB
    if (introRequestId) {
      await prisma.introRequest.updateMany({
        where: { id: introRequestId, requesterId: userId },
        data: { draftMessage },
      });
    }

    return NextResponse.json({ draftMessage });
  } catch (error) {
    console.error("Draft intro AI route error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
