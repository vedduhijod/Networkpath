import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { generateEmbedding } from "./embeddings.js";
import { initWorker } from "./worker.js";

dotenv.config();

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || process.env.NEXT_PUBLIC_APP_URL || "*";
app.use(cors({
  origin: corsOrigin === "*" ? true : corsOrigin,
  credentials: true,
}));
app.use(express.json());

const prisma = new PrismaClient();
const PORT = process.env.PORT || 5001;

const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey && apiKey.trim() !== "" ? new GoogleGenerativeAI(apiKey) : null;

// Initialize BullMQ worker
try {
  initWorker();
} catch (err) {
  console.warn("[RAG SERVICE WARN] Worker initialization warning:", err);
}

// Health check endpoint
app.get("/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "healthy",
      service: "rag-chat-service",
      port: PORT,
      timestamp: new Date().toISOString(),
      database: "connected",
      embeddingModel: "Xenova/bge-base-en-v1.5",
    });
  } catch (error: any) {
    res.status(500).json({
      status: "unhealthy",
      service: "rag-chat-service",
      error: error.message,
    });
  }
});

interface QueryIntent {
  companyTerms: string[];
  nameTerms: string[];
  roleTerms: string[];
  isReferralQuery: boolean;
  isGuidanceQuery: boolean;
  isAiQuery: boolean;
}

function parseQueryIntent(query: string): QueryIntent {
  const qLower = query.toLowerCase();

  // Known company keywords
  const companies = ["google", "bnp", "paribas", "target", "cisco", "cognizant", "zensar", "persistent", "capgemini", "siemens", "microsoft", "amazon", "apple", "meta", "ibm"];
  const companyTerms = companies.filter((c) => qLower.includes(c));

  // Role terms
  const roles = ["software engineer", "full stack", "backend", "frontend", "developer", "data scientist", "ux researcher", "recruiter", "manager", "product manager", "analyst", "architect"];
  const roleTerms = roles.filter((r) => qLower.includes(r));

  // Name extraction (simple capitalized word heuristic)
  const nameMatch = query.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/g);
  const nameTerms = (nameMatch || []).filter(
    (n) => !["Google", "Bnp", "Paribas", "Target", "Cisco", "Who", "What", "How", "Tell", "Can", "Could", "Help", "I"].includes(n)
  );

  const isReferralQuery = qLower.includes("referral") || qLower.includes("refer") || qLower.includes("recommend");
  const isGuidanceQuery = qLower.includes("help") || qLower.includes("guidance") || qLower.includes("advice") || qLower.includes("approach");
  const isAiQuery = qLower.includes("ai") || qLower.includes("artificial intelligence") || qLower.includes("machine learning");

  return { companyTerms, nameTerms, roleTerms, isReferralQuery, isGuidanceQuery, isAiQuery };
}

// -------------------------------------------------------------------
// 1. HYBRID NETWORK SEARCH & RANKING ENDPOINT
// -------------------------------------------------------------------
app.post("/chat", async (req, res) => {
  const t0Start = performance.now();

  try {
    const { message, userId } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Message string is required" });
    }

    if (!userId || typeof userId !== "string") {
      return res.status(401).json({ error: "Authenticated userId is required for user-scoped access" });
    }

    const sanitizedMessage = message.trim();
    const t0Route = performance.now();
    const intent = parseQueryIntent(sanitizedMessage);
    const t1Route = performance.now();

    // CHANNEL 1: Structured SQL Search
    const t0Sql = performance.now();
    const sqlConditions: string[] = ['c."ownerUserId" = $1'];
    const sqlParams: any[] = [userId];
    let paramIdx = 2;

    if (intent.companyTerms.length > 0) {
      const companyConditions = intent.companyTerms.map((c) => {
        sqlParams.push(`%${c}%`);
        return `c.company ILIKE $${paramIdx++}`;
      });
      sqlConditions.push(`(${companyConditions.join(" OR ")})`);
    }

    if (intent.nameTerms.length > 0) {
      const nameConditions = intent.nameTerms.map((n) => {
        sqlParams.push(`%${n}%`);
        return `(c."firstName" ILIKE $${paramIdx} OR c."lastName" ILIKE $${paramIdx} OR (c."firstName" || ' ' || c."lastName") ILIKE $${paramIdx++})`;
      });
      sqlConditions.push(`(${nameConditions.join(" OR ")})`);
    }

    const structuredCandidates = await prisma.$queryRawUnsafe<Array<any>>(
      `SELECT c.id, c."firstName", c."lastName", c.company, c.position, c."relationshipType", c.notes, c."lastInteractionAt", c."connectedOn", c."linkedinUrl"
       FROM connections c
       WHERE ${sqlConditions.join(" AND ")}
       LIMIT 20;`,
      ...sqlParams
    );
    const t1Sql = performance.now();

    // CHANNEL 2: Full-Text TSVECTOR Search across notes, company, position
    const t0Fts = performance.now();
    const ftsQuery = sanitizedMessage.replace(/[^\w\s]/g, " ").trim().split(/\s+/).join(" & ");
    let ftsCandidates: any[] = [];
    if (ftsQuery) {
      try {
        ftsCandidates = await prisma.$queryRawUnsafe<Array<any>>(
          `SELECT c.id, c."firstName", c."lastName", c.company, c.position, c."relationshipType", c.notes, c."lastInteractionAt", c."connectedOn", c."linkedinUrl"
           FROM connections c
           WHERE c."ownerUserId" = $1
             AND (
               to_tsvector('english', coalesce(c.notes, '') || ' ' || coalesce(c.company, '') || ' ' || coalesce(c.position, '')) @@ to_tsquery('english', $2)
             )
           LIMIT 20;`,
          userId,
          ftsQuery
        );
      } catch (e) {
        // Fallback ILIKE keyword search if tsquery parsing fails
        ftsCandidates = await prisma.$queryRawUnsafe<Array<any>>(
          `SELECT c.id, c."firstName", c."lastName", c.company, c.position, c."relationshipType", c.notes, c."lastInteractionAt", c."connectedOn", c."linkedinUrl"
           FROM connections c
           WHERE c."ownerUserId" = $1 AND (c.notes ILIKE $2 OR c.company ILIKE $2 OR c.position ILIKE $2)
           LIMIT 20;`,
          userId,
          `%${sanitizedMessage.slice(0, 30)}%`
        );
      }
    }
    const t1Fts = performance.now();

    // CHANNEL 3: Local BGE Semantic Search
    const t0Bge = performance.now();
    const queryEmbedding = await generateEmbedding(sanitizedMessage, true);
    const vectorStr = `[${queryEmbedding.join(",")}]`;
    const t1BgeEmbed = performance.now();

    const t0Pgv = performance.now();
    const semanticCandidates = await prisma.$queryRaw<Array<any>>`
      SELECT 
        c.id,
        c."firstName",
        c."lastName",
        c."company",
        c."position",
        c."relationshipType",
        c."notes",
        c."lastInteractionAt",
        c."connectedOn",
        c."linkedinUrl",
        (1 - (ce.embedding <=> ${vectorStr}::vector)) as similarity
      FROM connection_embeddings ce
      JOIN connections c ON ce."connectionId" = c.id
      WHERE ce."ownerUserId" = ${userId}
      ORDER BY ce.embedding <=> ${vectorStr}::vector ASC
      LIMIT 25;
    `;
    const t1Pgv = performance.now();

    // FUSION & NETWORKPATH RANKING ENGINE
    const t0Rank = performance.now();
    const candidateMap = new Map<string, any>();

    // Merge candidates
    [...structuredCandidates, ...ftsCandidates, ...semanticCandidates].forEach((c) => {
      if (!candidateMap.has(c.id)) {
        candidateMap.set(c.id, {
          ...c,
          similarity: c.similarity || 0,
        });
      }
    });

    const pool = Array.from(candidateMap.values());

    // Calculate NetworkPath Ranking Formula for each candidate
    const rankedPool = pool.map((c) => {
      let companyScore = 0;
      let nameScore = 0;
      let roleScore = 0;
      let notesBoost = 0;
      let relationshipScore = 0;
      let recencyScore = 0;

      const compLower = (c.company || "").toLowerCase();
      const posLower = (c.position || "").toLowerCase();
      const nameLower = `${c.firstName} ${c.lastName}`.toLowerCase();
      const notesLower = (c.notes || "").toLowerCase();

      // Company Match
      if (intent.companyTerms.some((t) => compLower.includes(t))) {
        companyScore = 0.40;
      }

      // Name Match
      if (intent.nameTerms.some((n) => nameLower.includes(n.toLowerCase()))) {
        nameScore = 0.50;
      }

      // Role Match
      if (intent.roleTerms.some((r) => posLower.includes(r))) {
        roleScore = 0.25;
      }

      // Notes Boost Evaluation (Evaluates relevance of personal notes to query intent)
      if (c.notes && c.notes.trim()) {
        notesBoost += 0.05; // Baseline notes existence bonus

        if (intent.isReferralQuery && (notesLower.includes("referral") || notesLower.includes("refer") || notesLower.includes("recommend") || notesLower.includes("offered"))) {
          notesBoost += 0.20;
        }
        if (intent.isGuidanceQuery && (notesLower.includes("helpful") || notesLower.includes("approachable") || notesLower.includes("guidance") || notesLower.includes("advice"))) {
          notesBoost += 0.20;
        }
        if (intent.isAiQuery && (notesLower.includes("ai") || notesLower.includes("machine learning") || notesLower.includes("system design"))) {
          notesBoost += 0.20;
        }
      }

      // Relationship Score
      switch (c.relationshipType) {
        case "COLLEAGUE": relationshipScore = 0.10; break;
        case "ALUMNI": relationshipScore = 0.08; break;
        case "MUTUAL_FRIEND": relationshipScore = 0.06; break;
        case "CONFERENCE": relationshipScore = 0.04; break;
        default: relationshipScore = 0.01; break;
      }

      // Recency Score
      if (c.lastInteractionAt) {
        const daysDiff = (Date.now() - new Date(c.lastInteractionAt).getTime()) / (1000 * 3600 * 24);
        if (daysDiff <= 30) recencyScore = 0.08;
        else if (daysDiff <= 90) recencyScore = 0.05;
      }

      const finalScore = companyScore + nameScore + roleScore + (c.similarity * 0.35) + notesBoost + relationshipScore + recencyScore;

      return {
        ...c,
        finalScore,
        companyMatch: companyScore > 0,
        nameMatch: nameScore > 0,
        notesBoosted: notesBoost > 0.05,
      };
    });

    // Sort by Final NetworkPath Utility Score descending
    rankedPool.sort((a, b) => b.finalScore - a.finalScore);
    const topCandidates = rankedPool.slice(0, 5);
    const t1Rank = performance.now();

    // GEMINI LLM ANSWER GENERATION
    const t0Gem = performance.now();
    let answerText = "";

    if (genAI && topCandidates.length > 0) {
      try {
        const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });
        const candidatesPrompt = topCandidates.map((c, i) => 
          `[Candidate ${i + 1}] ${c.firstName} ${c.lastName} | Position: "${c.position || "N/A"}" | Company: "${c.company || "N/A"}" | Relationship: ${c.relationshipType} | Personal Notes: "${c.notes || "None"}" | Final Utility Score: ${(c.finalScore * 100).toFixed(1)}%`
        ).join("\n");

        const prompt = `You are NetworkPath AI, a professional networking copilot.
Answer the user's request based ONLY on their network candidates listed below.
For each candidate mentioned, explain why they are a strong match based on their company, position, relationship, or user notes.

User Query: "${sanitizedMessage}"

Candidate Pool:
${candidatesPrompt}

Provide a concise, helpful response with markdown formatting. Recommend the single best person first.`;

        const geminiResult = await model.generateContent(prompt);
        answerText = geminiResult.response.text();
      } catch (llmErr) {
        console.warn("[RAG CHAT WARN] Gemini LLM answer generation failed, using structured candidate template:", llmErr);
        answerText = `Based on your network data, here are your top matching connections:\n\n` +
          topCandidates.map((c, i) => `${i + 1}. **${c.firstName} ${c.lastName}** — ${c.position || "N/A"} at **${c.company || "N/A"}** (${c.relationshipType})`).join("\n");
      }
    } else {
      answerText = `Based on your network data, here are your top matching connections:\n\n` +
        topCandidates.map((c, i) => `${i + 1}. **${c.firstName} ${c.lastName}** — ${c.position || "N/A"} at **${c.company || "N/A"}** (${c.relationshipType})`).join("\n");
    }
    const t1Gem = performance.now();
    const t1Total = performance.now();

    const formattedSources = topCandidates.map((c) => ({
      id: c.id,
      name: `${c.firstName} ${c.lastName}`,
      company: c.company || "N/A",
      position: c.position || "N/A",
      relationshipType: c.relationshipType,
      notes: c.notes || null,
      linkedinUrl: c.linkedinUrl,
      similarityScore: c.similarity,
      finalUtilityScore: c.finalScore,
      notesBoosted: c.notesBoosted,
    }));

    return res.json({
      answer: answerText,
      sources: formattedSources,
      candidatesCount: rankedPool.length,
      latency: {
        routingTimeMs: (t1Route - t0Route).toFixed(2),
        sqlTimeMs: (t1Sql - t0Sql).toFixed(2),
        ftsTimeMs: (t1Fts - t0Fts).toFixed(2),
        bgeEmbedTimeMs: (t1BgeEmbed - t0Bge).toFixed(2),
        pgvectorTimeMs: (t1Pgv - t0Pgv).toFixed(2),
        rankingTimeMs: (t1Rank - t0Rank).toFixed(2),
        geminiTimeMs: (t1Gem - t0Gem).toFixed(2),
        totalTimeMs: (t1Total - t0Start).toFixed(2),
      },
    });
  } catch (error: any) {
    console.error("[RAG CHAT ERROR]", error);
    res.status(500).json({ error: "RAG chat processing failed", details: error.message });
  }
});

// -------------------------------------------------------------------
// 2. PERSON COPILOT CHAT ENDPOINT
// -------------------------------------------------------------------
app.post("/copilot/chat", async (req, res) => {
  const t0Start = performance.now();

  try {
    const { connectionId, message, userId } = req.body;

    if (!connectionId || !userId || !message) {
      return res.status(400).json({ error: "connectionId, userId, and message are required" });
    }

    // Verify ownership & load connection profile
    const conn = await prisma.connection.findFirst({
      where: { id: connectionId, ownerUserId: userId },
      include: {
        conversations: {
          include: {
            messages: { orderBy: { createdAt: "asc" }, take: 10 },
          },
          orderBy: { updatedAt: "desc" },
          take: 1,
        },
      },
    });

    if (!conn) {
      return res.status(404).json({ error: "Connection not found or unauthorized" });
    }

    const latestConv = conn.conversations[0];
    const previousMessages = latestConv?.messages || [];
    const convSummary = latestConv?.summary || "No previous conversation summary.";

    let answerText = "";

    if (genAI) {
      try {
        const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

        const historyFormatted = previousMessages
          .map((m) => `${m.sender}: "${m.content}"`)
          .join("\n");

        const prompt = `You are Person Copilot for NetworkPath. You are giving personalized advice to the user regarding their connection, ${conn.firstName} ${conn.lastName}.

CONNECTION PROFILE:
- Name: ${conn.firstName} ${conn.lastName}
- Company: ${conn.company || "N/A"}
- Position: ${conn.position || "N/A"}
- Relationship Type: ${conn.relationshipType}
- User Notes: "${conn.notes || "None"}"
- Reconnect Tip: "${conn.aiReconnectTip || "None"}"
- Last Interaction: ${conn.lastInteractionAt ? conn.lastInteractionAt.toISOString() : "Unknown"}

PREVIOUS CONVERSATION SUMMARY:
"${convSummary}"

RECENT MESSAGES HISTORY:
${historyFormatted || "No recent stored chat history."}

USER REQUEST:
"${message}"

Give specific, highly actionable advice or draft outreach messaging based strictly on ${conn.firstName}'s profile, notes, and past conversation history. Do NOT invent facts.`;

        const result = await model.generateContent(prompt);
        answerText = result.response.text();
      } catch (genErr: any) {
        console.error("[COPILOT GEMINI GENERATION ERROR]", genErr);
        const errMsg = genErr?.message || String(genErr);
        const isQuota = genErr?.status === 429 || errMsg.includes("429") || errMsg.toLowerCase().includes("quota");
        const isModel = genErr?.status === 404 || errMsg.includes("404") || errMsg.toLowerCase().includes("not found");

        if (isQuota) {
          return res.status(429).json({
            error: "AI generation quota is temporarily unavailable. Your connection data and conversation history are safe.",
            code: "AI_QUOTA_ERROR",
          });
        } else if (isModel) {
          return res.status(503).json({
            error: "The AI model is temporarily unavailable. Please try again later.",
            code: "AI_MODEL_ERROR",
          });
        } else {
          return res.status(500).json({
            error: "Copilot could not generate a response right now. Please try again.",
            code: "AI_GENERATION_ERROR",
            details: errMsg,
          });
        }
      }
    } else {
      answerText = `Here is advice for connecting with ${conn.firstName} ${conn.lastName} (${conn.position} at ${conn.company}): Refer to your notes ("${conn.notes || "None"}") and start with a warm opening about their work at ${conn.company}.`;
    }

    // Store turn in conversation history
    let convId = latestConv?.id;
    if (!convId) {
      const newConv = await prisma.conversation.create({
        data: {
          userId,
          connectionId: conn.id,
          title: `Copilot Session with ${conn.firstName}`,
        },
      });
      convId = newConv.id;
    }

    await prisma.message.createMany({
      data: [
        { conversationId: convId, sender: "USER", content: message },
        { conversationId: convId, sender: "ASSISTANT", content: answerText },
      ],
    });

    const t1Total = performance.now();

    return res.json({
      answer: answerText,
      connection: {
        id: conn.id,
        name: `${conn.firstName} ${conn.lastName}`,
        company: conn.company,
        position: conn.position,
        notes: conn.notes,
      },
      latencyMs: (t1Total - t0Start).toFixed(2),
    });
  } catch (err: any) {
    console.error("[COPILOT CHAT ERROR]", err);
    return res.status(500).json({ error: "Person Copilot chat failed", details: err.message });
  }
});

// -------------------------------------------------------------------
// 3. IMPORT / PASTE CHAT TRANSCRIPT ENDPOINT
// -------------------------------------------------------------------
app.post("/copilot/import-chat", async (req, res) => {
  try {
    const { connectionId, userId, rawTranscript } = req.body;

    if (!connectionId || !userId || !rawTranscript) {
      return res.status(400).json({ error: "connectionId, userId, and rawTranscript are required" });
    }

    const conn = await prisma.connection.findFirst({
      where: { id: connectionId, ownerUserId: userId },
    });

    if (!conn) {
      return res.status(404).json({ error: "Connection not found or unauthorized" });
    }

    // 1. Create Conversation record
    const conv = await prisma.conversation.create({
      data: {
        userId,
        connectionId: conn.id,
        title: `Pasted Chat Transcript (${new Date().toLocaleDateString()})`,
      },
    });

    // 2. Store original raw message without overwriting
    await prisma.message.create({
      data: {
        conversationId: conv.id,
        sender: "USER",
        content: `[PASTED TRANSCRIPT]:\n${rawTranscript}`,
      },
    });

    // 3. Synthesize summary & relationship insight via Gemini LLM
    let summaryText = `Imported chat transcript on ${new Date().toLocaleDateString()}.`;
    if (genAI) {
      try {
        const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });
        const prompt = `Summarize the following chat transcript between the user and ${conn.firstName} ${conn.lastName} (${conn.position} at ${conn.company}).
Extract:
1. Key topics discussed
2. Specific commitments or referral agreements made
3. Actionable follow-up steps

TRANSCRIPT:
"${rawTranscript}"`;

        const result = await model.generateContent(prompt);
        summaryText = result.response.text();
      } catch (genErr: any) {
        console.warn("[IMPORT CHAT GEMINI ERROR] Failed to generate AI summary, using default summary:", genErr);
        summaryText = `Imported chat transcript on ${new Date().toLocaleDateString()} (${rawTranscript.slice(0, 100)}...).`;
      }
    }

    // Update conversation summary
    await prisma.conversation.update({
      where: { id: conv.id },
      data: { summary: summaryText },
    });

    // Update Connection lastInteractionAt
    await prisma.connection.update({
      where: { id: conn.id },
      data: { lastInteractionAt: new Date() },
    });

    // Update Connection Embedding locally with updated summary
    const updatedContent = `${conn.firstName} ${conn.lastName} | ${conn.position || "N/A"} at ${conn.company || "N/A"} | Relationship: ${conn.relationshipType} | Notes: ${conn.notes || "None"} | Past Conversation Summary: ${summaryText}`;
    const newEmbedding = await generateEmbedding(updatedContent, false);
    const vectorStr = `[${newEmbedding.join(",")}]`;

    await prisma.$executeRawUnsafe(
      `INSERT INTO connection_embeddings (id, "connectionId", "ownerUserId", content, embedding, "modelName", "createdAt", "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, $3, $4::vector, 'Xenova/bge-base-en-v1.5', NOW(), NOW())
       ON CONFLICT ("connectionId") DO UPDATE
       SET content = EXCLUDED.content,
           embedding = EXCLUDED.embedding,
           "modelName" = EXCLUDED."modelName",
           "updatedAt" = NOW();`,
      conn.id,
      conn.ownerUserId,
      updatedContent,
      vectorStr
    );

    res.json({
      success: true,
      conversationId: conv.id,
      summary: summaryText,
      connection: {
        id: conn.id,
        name: `${conn.firstName} ${conn.lastName}`,
        lastInteractionAt: new Date(),
      },
    });
  } catch (err: any) {
    console.error("[PASTE CHAT ERROR]", err);
    res.status(500).json({ error: "Import chat failed", details: err.message });
  }
});

// -------------------------------------------------------------------
// 4. GET PERSON COPILOT CONVERSATION HISTORY
// -------------------------------------------------------------------
app.get("/copilot/history/:connectionId", async (req, res) => {
  try {
    const { connectionId } = req.params;
    const userId = req.query.userId as string;

    if (!connectionId || !userId) {
      return res.status(400).json({ error: "connectionId and userId query param are required" });
    }

    const conversations = await prisma.conversation.findMany({
      where: { connectionId, userId },
      include: {
        messages: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { updatedAt: "desc" },
    });

    res.json({ conversations });
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch copilot history", details: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`[RAG SERVICE] Running on port ${PORT}`);
});
