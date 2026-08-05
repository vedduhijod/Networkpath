import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RelationshipType } from "@prisma/client";

export async function GET(request: NextRequest) {
  const startTime = performance.now();

  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20")));
    const search = searchParams.get("search") || "";
    const relationship = searchParams.get("relationship") as RelationshipType | null;
    const sortBy = searchParams.get("sortBy") || "connectedOn";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";

    const where: Record<string, unknown> = {
      ownerUserId: userId,
    };

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { company: { contains: search, mode: "insensitive" } },
        { position: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    if (relationship && Object.values(RelationshipType).includes(relationship)) {
      where.relationshipType = relationship;
    }

    const total = await prisma.connection.count({ where });

    const connections = await prisma.connection.findMany({
      where,
      orderBy: { [sortBy]: sortOrder },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        linkedinUrl: true,
        email: true,
        company: true,
        position: true,
        connectedOn: true,
        relationshipType: true,
        notes: true,
        lastInteractionAt: true,
        createdAt: true,
      },
    });

    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG] GET /api/connections - 200 OK - ${durationMs}ms (count: ${connections.length}/${total})`);

    return NextResponse.json({
      connections,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Get connections error:", error);
    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG] GET /api/connections - 500 ERROR - ${durationMs}ms`);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
