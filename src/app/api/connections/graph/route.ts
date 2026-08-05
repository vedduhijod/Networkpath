import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getGraphCache, setGraphCache } from "@/lib/redis";

export interface GraphNodeData {
  label: string;
  firstName: string;
  lastName: string;
  company: string | null;
  position: string | null;
  relationshipType: string;
  connectedOn: string | null;
  notes: string | null;
  lastInteractionAt: string | null;
  linkedinUrl: string | null;
  isYou?: boolean;
}

export interface ReactFlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: GraphNodeData;
}

export interface ReactFlowEdge {
  id: string;
  source: string;
  target: string;
  animated: boolean;
  style?: Record<string, string>;
}

export async function GET(request: NextRequest) {
  const startTime = performance.now();

  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check Redis cache first
    const cachedGraph = await getGraphCache<{
      nodes: ReactFlowNode[];
      edges: ReactFlowEdge[];
      stats: Record<string, unknown>;
    }>(userId);

    if (cachedGraph) {
      const durationMs = (performance.now() - startTime).toFixed(2);
      console.log(
        `[PERF LOG] GET /api/connections/graph - 200 OK (CACHE HIT) - ${durationMs}ms (nodes: ${cachedGraph.nodes.length})`
      );
      return NextResponse.json({
        ...cachedGraph,
        stats: {
          ...cachedGraph.stats,
          executionTimeMs: parseFloat(durationMs),
          cache: "HIT",
        },
      });
    }

    const connections = await prisma.connection.findMany({
      where: { ownerUserId: userId },
      orderBy: { firstName: "asc" },
    });

    const nodes: ReactFlowNode[] = [];
    const edges: ReactFlowEdge[] = [];

    nodes.push({
      id: "you",
      type: "youNode",
      position: { x: 0, y: 0 },
      data: {
        label: "You",
        firstName: "You",
        lastName: "",
        company: "Your Network Hub",
        position: "Root",
        relationshipType: "YOU",
        connectedOn: null,
        notes: null,
        lastInteractionAt: null,
        linkedinUrl: null,
        isYou: true,
      },
    });

    const total = connections.length;
    if (total > 0) {
      const ringConfig = [
        { max: 12, radius: 260 },
        { max: 24, radius: 480 },
        { max: 36, radius: 700 },
        { max: 48, radius: 920 },
      ];

      let connectionIndex = 0;
      for (const ring of ringConfig) {
        if (connectionIndex >= total) break;
        const countInRing = Math.min(ring.max, total - connectionIndex);
        const angleStep = (2 * Math.PI) / countInRing;
        const angleOffset = connectionIndex % 2 === 0 ? 0 : Math.PI / countInRing;

        for (let i = 0; i < countInRing; i++) {
          const conn = connections[connectionIndex];
          const angle = i * angleStep + angleOffset;
          const x = Math.round(ring.radius * Math.cos(angle));
          const y = Math.round(ring.radius * Math.sin(angle));

          nodes.push({
            id: conn.id,
            type: "connectionNode",
            position: { x, y },
            data: {
              label: `${conn.firstName} ${conn.lastName}`,
              firstName: conn.firstName,
              lastName: conn.lastName,
              company: conn.company,
              position: conn.position,
              relationshipType: conn.relationshipType,
              connectedOn: conn.connectedOn ? conn.connectedOn.toISOString() : null,
              notes: conn.notes,
              lastInteractionAt: conn.lastInteractionAt ? conn.lastInteractionAt.toISOString() : null,
              linkedinUrl: conn.linkedinUrl,
            },
          });

          edges.push({
            id: `e-you-${conn.id}`,
            source: "you",
            target: conn.id,
            animated: false,
          });

          connectionIndex++;
        }
      }

      while (connectionIndex < total) {
        const conn = connections[connectionIndex];
        const ringNumber = Math.floor(connectionIndex / 40) + 4;
        const radius = 220 * ringNumber;
        const angle = (connectionIndex * 0.35) % (2 * Math.PI);
        const x = Math.round(radius * Math.cos(angle));
        const y = Math.round(radius * Math.sin(angle));

        nodes.push({
          id: conn.id,
          type: "connectionNode",
          position: { x, y },
          data: {
            label: `${conn.firstName} ${conn.lastName}`,
            firstName: conn.firstName,
            lastName: conn.lastName,
            company: conn.company,
            position: conn.position,
            relationshipType: conn.relationshipType,
            connectedOn: conn.connectedOn ? conn.connectedOn.toISOString() : null,
            notes: conn.notes,
            lastInteractionAt: conn.lastInteractionAt ? conn.lastInteractionAt.toISOString() : null,
            linkedinUrl: conn.linkedinUrl,
          },
        });

        edges.push({
          id: `e-you-${conn.id}`,
          source: "you",
          target: conn.id,
          animated: false,
        });

        connectionIndex++;
      }
    }

    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG] GET /api/connections/graph - 200 OK (CACHE MISS) - ${durationMs}ms (nodes: ${nodes.length})`);

    const resultData = {
      nodes,
      edges,
      stats: {
        totalConnections: connections.length,
      },
    };

    // Asynchronously save to Redis cache (10 min default TTL)
    await setGraphCache(userId, resultData);

    return NextResponse.json({
      ...resultData,
      stats: {
        ...resultData.stats,
        executionTimeMs: parseFloat(durationMs),
        cache: "MISS",
      },
    });
  } catch (error) {
    console.error("Graph endpoint error:", error);
    const durationMs = (performance.now() - startTime).toFixed(2);
    console.log(`[PERF LOG] GET /api/connections/graph - 500 ERROR - ${durationMs}ms`);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
