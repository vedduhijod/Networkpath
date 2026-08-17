import { Worker, Queue } from "bullmq";
import Redis from "ioredis";
import { PrismaClient } from "@prisma/client";
import { generateEmbedding } from "./embeddings.js";

const prisma = new PrismaClient();

const redisUrl = process.env.REDIS_URL;
let connectionOptions: any = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
  maxRetriesPerRequest: null,
};

if (redisUrl) {
  try {
    const parsed = new URL(redisUrl);
    connectionOptions = {
      host: parsed.hostname,
      port: parseInt(parsed.port || "6379", 10),
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      tls: parsed.protocol === "rediss:" ? {} : undefined,
      maxRetriesPerRequest: null,
    };
  } catch (e) {
    console.warn("[RAG WORKER WARN] Failed to parse REDIS_URL, using default options:", e);
  }
}

export const EMBEDDING_QUEUE_NAME = "connection-embeddings";

export function initWorker() {
  console.log(`[RAG WORKER] Initializing BullMQ worker listening on queue '${EMBEDDING_QUEUE_NAME}'...`);

  const worker = new Worker(
    EMBEDDING_QUEUE_NAME,
    async (job) => {
      console.log(`[RAG WORKER] Processing job ${job.id} (name: ${job.name})`, job.data);
      const { connectionId, ownerUserId, syncAll } = job.data;

      if (syncAll && ownerUserId) {
        await processSyncAllForUser(ownerUserId);
      } else if (connectionId) {
        await processSingleConnection(connectionId);
      } else {
        console.warn(`[RAG WORKER] Invalid job payload:`, job.data);
      }
    },
    { connection: connectionOptions }
  );

  worker.on("completed", (job) => {
    console.log(`[RAG WORKER] Job ${job.id} completed successfully`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[RAG WORKER] Job ${job?.id} failed:`, err);
  });

  // Run initial missing embedding backfill sync in background
  setTimeout(() => {
    backfillMissingEmbeddings().catch((err) => {
      console.error("[RAG WORKER] Backfill error:", err);
    });
  }, 3000);

  return worker;
}

export async function processSingleConnection(connectionId: string) {
  const conn = await prisma.connection.findUnique({
    where: { id: connectionId },
    select: {
      id: true,
      ownerUserId: true,
      firstName: true,
      lastName: true,
      company: true,
      position: true,
      relationshipType: true,
      notes: true,
    },
  });

  if (!conn) {
    console.warn(`[RAG WORKER] Connection ${connectionId} not found`);
    return;
  }

  const content = `${conn.firstName} ${conn.lastName} | ${conn.position || "N/A"} at ${conn.company || "N/A"} | Relationship: ${conn.relationshipType} | Notes: ${conn.notes || "None"}`;

  const embedding = await generateEmbedding(content);
  const vectorStr = `[${embedding.join(",")}]`;

  // Upsert embedding using raw query for pgvector type
  await prisma.$executeRawUnsafe(
    `
    INSERT INTO connection_embeddings (id, "connectionId", "ownerUserId", content, embedding, "createdAt", "updatedAt")
    VALUES (gen_random_uuid(), $1, $2, $3, $4::vector, NOW(), NOW())
    ON CONFLICT ("connectionId") DO UPDATE
    SET content = EXCLUDED.content,
        embedding = EXCLUDED.embedding,
        "updatedAt" = NOW();
    `,
    conn.id,
    conn.ownerUserId,
    content,
    vectorStr
  );

  console.log(`[RAG WORKER] Upserted embedding for connection ${conn.firstName} ${conn.lastName} (${conn.id})`);
}

export async function processSyncAllForUser(ownerUserId: string) {
  const connections = await prisma.connection.findMany({
    where: { ownerUserId },
    select: { id: true },
  });

  console.log(`[RAG WORKER] Syncing embeddings for ${connections.length} connections for user ${ownerUserId}...`);
  for (const conn of connections) {
    try {
      await processSingleConnection(conn.id);
    } catch (err) {
      console.error(`[RAG WORKER] Failed to process connection ${conn.id}:`, err);
    }
  }
}

export async function backfillMissingEmbeddings() {
  try {
    const unembedded = await prisma.$queryRaw<Array<{ id: string; ownerUserId: string }>>`
      SELECT c.id, c."ownerUserId"
      FROM connections c
      LEFT JOIN connection_embeddings ce ON c.id = ce."connectionId"
      WHERE ce.id IS NULL
      LIMIT 500;
    `;

    if (unembedded.length > 0) {
      console.log(`[RAG WORKER] Found ${unembedded.length} connections missing vector embeddings. Backfilling...`);
      for (const item of unembedded) {
        await processSingleConnection(item.id);
      }
    }
  } catch (err) {
    console.warn("[RAG WORKER] Backfill check error (pgvector extension might be initializing):", err);
  }
}
