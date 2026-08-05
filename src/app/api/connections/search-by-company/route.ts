import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const QuerySchema = z.object({
  q: z.string().min(1, "Search query is required"),
});

export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const qParam = searchParams.get("q") || "";

    const validation = QuerySchema.safeParse({ q: qParam });
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 }
      );
    }

    const query = validation.data.q.trim();

    // Find all connections matching company name
    const connections = await prisma.connection.findMany({
      where: {
        ownerUserId: userId,
        company: { contains: query, mode: "insensitive" },
      },
      orderBy: [{ company: "asc" }, { firstName: "asc" }],
      select: {
        id: true,
        firstName: true,
        lastName: true,
        company: true,
        position: true,
        linkedinUrl: true,
        relationshipType: true,
        connectedOn: true,
      },
    });

    // Group by company name
    const companyGroups: Record<string, typeof connections> = {};
    for (const conn of connections) {
      const compKey = conn.company || "Unknown Company";
      if (!companyGroups[compKey]) {
        companyGroups[compKey] = [];
      }
      companyGroups[compKey].push(conn);
    }

    return NextResponse.json({
      query,
      totalMatches: connections.length,
      companiesCount: Object.keys(companyGroups).length,
      groups: Object.entries(companyGroups).map(([company, items]) => ({
        company,
        count: items.length,
        connections: items,
      })),
    });
  } catch (error) {
    console.error("Company search error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
