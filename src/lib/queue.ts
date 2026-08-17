import { Queue } from "bullmq";

const redisUrl = process.env.REDIS_URL;
let connectionConfig: any = {
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: parseInt(process.env.REDIS_PORT || "6379", 10),
  maxRetriesPerRequest: null,
};

if (redisUrl) {
  try {
    const parsed = new URL(redisUrl);
    connectionConfig = {
      host: parsed.hostname,
      port: parseInt(parsed.port || "6379", 10),
      username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
      tls: parsed.protocol === "rediss:" ? {} : undefined,
      maxRetriesPerRequest: null,
    };
  } catch (e) {
    console.warn("[QUEUE WARN] Failed to parse REDIS_URL, using default connection options:", e);
  }
}

export const EMBEDDING_QUEUE_NAME = "connection-embeddings";

let embeddingQueue: Queue | null = null;

export function getEmbeddingQueue(): Queue | null {
  if (!embeddingQueue) {
    try {
      embeddingQueue = new Queue(EMBEDDING_QUEUE_NAME, {
        connection: connectionConfig,
      });
    } catch (err) {
      console.warn("[QUEUE WARN] Failed to initialize BullMQ Queue:", err);
    }
  }
  return embeddingQueue;
}

export async function enqueueEmbeddingJob(data: {
  connectionId?: string;
  ownerUserId?: string;
  syncAll?: boolean;
}) {
  try {
    const queue = getEmbeddingQueue();
    if (queue) {
      await queue.add("generate-embedding", data, {
        attempts: 3,
        backoff: { type: "exponential", delay: 1000 },
      });
      console.log(`[QUEUE] Enqueued embedding job:`, data);
    }
  } catch (err) {
    console.warn("[QUEUE WARN] Failed to enqueue embedding job:", err);
  }
}
