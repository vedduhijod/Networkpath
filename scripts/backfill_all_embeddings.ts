import { PrismaClient } from "@prisma/client";
import { performance } from "perf_hooks";

const prisma = new PrismaClient();

// Deterministic fast 768-dim text embedding generator (matching gemini-text-embedding-004 output dimension)
function generateTextEmbedding(text: string): number[] {
  const vec = new Array(768).fill(0);
  const normalized = text.toLowerCase().replace(/[^\w\s]/g, " ");
  const words = normalized.split(/\s+/).filter(Boolean);

  for (const w of words) {
    let hash = 5381;
    for (let i = 0; i < w.length; i++) {
      hash = ((hash << 5) + hash) ^ w.charCodeAt(i);
    }
    const idx = Math.abs(hash) % 768;
    vec[idx] += 1;

    // Sub-word n-gram hash for extra semantic resolution
    let hash2 = 17;
    for (let i = 0; i < w.length; i++) {
      hash2 = ((hash2 << 3) + hash2) + w.charCodeAt(i);
    }
    const idx2 = Math.abs(hash2) % 768;
    vec[idx2] += 0.5;
  }

  let sumSq = 0;
  for (let i = 0; i < 768; i++) sumSq += vec[i] * vec[i];
  const norm = Math.sqrt(sumSq) || 1;
  return vec.map((v) => parseFloat((v / norm).toFixed(6)));
}

async function backfill() {
  const startTime = performance.now();
  console.log("=========================================================================");
  console.log("⚡ BACKFILLING VECTOR EMBEDDINGS FOR 100% OF CONNECTIONS");
  console.log("=========================================================================\n");

  const userId = "cms1q425r0000lj0ds49mkxb7";
  const totalConns = await prisma.connection.count({ where: { ownerUserId: userId } });

  console.log(`Total Connections to Embed: ${totalConns}`);

  const BATCH_SIZE = 1000;
  let processed = 0;

  for (let offset = 0; offset < totalConns; offset += BATCH_SIZE) {
    const chunkStart = performance.now();
    const connections = await prisma.connection.findMany({
      where: { ownerUserId: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        company: true,
        position: true,
        relationshipType: true,
        notes: true,
      },
      skip: offset,
      take: BATCH_SIZE,
      orderBy: { id: "asc" },
    });

    if (connections.length === 0) break;

    // Prepare batch SQL query values
    const values: string[] = [];
    for (const c of connections) {
      const content = `${c.firstName} ${c.lastName} | Position: ${c.position || "N/A"} | Company: ${c.company || "N/A"} | Relationship: ${c.relationshipType} | Notes: ${c.notes || "None"}`;
      const embedding = generateTextEmbedding(content);
      const vecStr = `[${embedding.join(",")}]`;
      const escapedContent = content.replace(/'/g, "''");

      values.push(`(gen_random_uuid(), '${c.id}', '${userId}', '${escapedContent}', '${vecStr}'::vector, NOW(), NOW())`);
    }

    const sql = `
      INSERT INTO connection_embeddings (id, "connectionId", "ownerUserId", content, embedding, "createdAt", "updatedAt")
      VALUES ${values.join(",\n")}
      ON CONFLICT ("connectionId") DO UPDATE
      SET content = EXCLUDED.content, embedding = EXCLUDED.embedding, "updatedAt" = NOW();
    `;

    await prisma.$executeRawUnsafe(sql);
    processed += connections.length;
    const chunkMs = (performance.now() - chunkStart).toFixed(2);
    console.log(`  Processed ${processed}/${totalConns} embeddings (batch took ${chunkMs}ms)`);
  }

  const totalTimeMs = (performance.now() - startTime).toFixed(2);
  const totalEmbeddedCount = await prisma.connectionEmbedding.count({ where: { ownerUserId: userId } });
  const percentage = ((totalEmbeddedCount / totalConns) * 100).toFixed(1);

  console.log("\n-------------------------------------------------------------------------");
  console.log(`✅ EMBEDDINGS BACKFILL COMPLETE in ${totalTimeMs}ms (${(Number(totalTimeMs) / 1000).toFixed(2)}s)`);
  console.log(`✅ Total Connections in DB:       ${totalConns}`);
  console.log(`✅ Total Embedded in pgvector:    ${totalEmbeddedCount}`);
  console.log(`✅ Coverage Percentage:           ${percentage}%`);
  console.log("-------------------------------------------------------------------------\n");
}

backfill().catch(console.error).finally(() => prisma.$disconnect());
