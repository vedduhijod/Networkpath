import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { IntroRequestStatus } from "@prisma/client";
import { z } from "zod";

const UpdateIntroSchema = z.object({
  status: z.nativeEnum(IntroRequestStatus).optional(),
  draftMessage: z.string().optional().nullable(),
  targetName: z.string().min(1).optional(),
  targetCompany: z.string().min(1).optional(),
  targetPosition: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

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

    const validation = UpdateIntroSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const existing = await prisma.introRequest.findFirst({
      where: { id, requesterId: userId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Intro request not found" },
        { status: 404 }
      );
    }

    const updated = await prisma.introRequest.update({
      where: { id },
      data: validation.data,
      include: {
        bridgeConnection: true,
      },
    });

    return NextResponse.json({ introRequest: updated });
  } catch (error) {
    console.error("PATCH intro request error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.introRequest.findFirst({
      where: { id, requesterId: userId },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Intro request not found" },
        { status: 404 }
      );
    }

    await prisma.introRequest.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Intro request deleted" });
  } catch (error) {
    console.error("DELETE intro request error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
