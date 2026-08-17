import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseLinkedInCSV } from "@/lib/csv/parser";
import { invalidateGraphCache, invalidateAnalyticsCache } from "@/lib/redis";
import { enqueueEmbeddingJob } from "@/lib/queue";

export async function POST(request: NextRequest) {
  const startTime = performance.now();

  try {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided. Please upload a CSV file." },
        { status: 400 }
      );
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      return NextResponse.json(
        { error: "Only CSV files are accepted" },
        { status: 400 }
      );
    }

    // Read file content
    const csvContent = await file.text();

    if (!csvContent.trim()) {
      return NextResponse.json(
        { error: "The uploaded file is empty" },
        { status: 400 }
      );
    }

    // Measure CSV Parse Time
    const parseStart = performance.now();
    const { connections, errors, skippedPreambleLines } =
      parseLinkedInCSV(csvContent);
    const parseEnd = performance.now();
    const parseDurationMs = parseFloat((parseEnd - parseStart).toFixed(2));

    if (connections.length === 0 && errors.length > 0) {
      return NextResponse.json(
        {
          error: "Could not parse any connections from the CSV",
          details: errors,
        },
        { status: 400 }
      );
    }

    // Measure Database Upsert Time
    const upsertStart = performance.now();
    let imported = 0;
    let updated = 0;
    let skipped = 0;

    const BATCH_SIZE = 500;
    for (let i = 0; i < connections.length; i += BATCH_SIZE) {
      const chunk = connections.slice(i, i + BATCH_SIZE);
      const chunkUrls = chunk.map((c) => c.linkedinUrl);

      try {
        const existingList = await prisma.connection.findMany({
          where: {
            ownerUserId: userId,
            linkedinUrl: { in: chunkUrls },
          },
          select: {
            id: true,
            linkedinUrl: true,
            lastInteractionAt: true,
          },
        });

        const existingMap = new Map(
          existingList.map((item) => [item.linkedinUrl, item])
        );

        const toCreate: Array<{
          ownerUserId: string;
          firstName: string;
          lastName: string;
          linkedinUrl: string;
          email: string | null;
          company: string | null;
          position: string | null;
          connectedOn: Date | null;
          lastInteractionAt: Date | null;
        }> = [];

        const toUpdateTx: Array<ReturnType<typeof prisma.connection.update>> = [];

        for (const conn of chunk) {
          const existing = existingMap.get(conn.linkedinUrl);
          if (existing) {
            toUpdateTx.push(
              prisma.connection.update({
                where: { id: existing.id },
                data: {
                  firstName: conn.firstName,
                  lastName: conn.lastName,
                  email: conn.email,
                  company: conn.company,
                  position: conn.position,
                  connectedOn: conn.connectedOn,
                  ...(existing.lastInteractionAt === null && conn.connectedOn
                    ? { lastInteractionAt: conn.connectedOn }
                    : {}),
                },
              })
            );
          } else {
            toCreate.push({
              ownerUserId: userId,
              firstName: conn.firstName,
              lastName: conn.lastName,
              linkedinUrl: conn.linkedinUrl,
              email: conn.email,
              company: conn.company,
              position: conn.position,
              connectedOn: conn.connectedOn,
              lastInteractionAt: conn.connectedOn || null,
            });
          }
        }

        if (toCreate.length > 0) {
          const res = await prisma.connection.createMany({
            data: toCreate,
            skipDuplicates: true,
          });
          imported += res.count;
        }

        if (toUpdateTx.length > 0) {
          await prisma.$transaction(toUpdateTx);
          updated += toUpdateTx.length;
        }
      } catch (err) {
        console.error("Batch processing error:", err);
        skipped += chunk.length;
      }
    }

    const upsertEnd = performance.now();
    const upsertDurationMs = parseFloat((upsertEnd - upsertStart).toFixed(2));

    const endTime = performance.now();
    const totalProcessingTimeMs = parseFloat((endTime - startTime).toFixed(2));

    // Console Logging for Terminal Observation
    console.log("\n" + "=".repeat(60));
    console.log("📊 METRICS: CSV IMPORT INSTRUMENTATION");
    console.log("=".repeat(60));
    console.log(`File Name:              ${file.name}`);
    console.log(`File Size:              ${(file.size / 1024).toFixed(2)} KB`);
    console.log(`Preamble Lines Skipped: ${skippedPreambleLines}`);
    console.log(`Valid Rows Parsed:      ${connections.length}`);
    console.log(`Parse Errors / Skipped: ${errors.length}`);
    console.log("-".repeat(60));
    console.log(`New Rows Imported:      ${imported}`);
    console.log(`Existing Rows Updated:  ${updated}`);
    console.log(`Database Skipped/Error: ${skipped}`);
    console.log("-".repeat(60));
    console.log(`Parse Duration:         ${parseDurationMs} ms`);
    console.log(`Upsert Duration:        ${upsertDurationMs} ms`);
    console.log(`Total Processing Time:  ${totalProcessingTimeMs} ms`);
    console.log("=".repeat(60) + "\n");

    // Invalidate cached graph and analytics data for user
    await Promise.all([
      invalidateGraphCache(userId),
      invalidateAnalyticsCache(userId),
    ]);

    // Asynchronously enqueue BullMQ job for vector embedding generation
    enqueueEmbeddingJob({ ownerUserId: userId, syncAll: true }).catch((err) => {
      console.warn("[IMPORT WARN] Failed to enqueue embedding sync job:", err);
    });

    return NextResponse.json({
      message: "Import completed",
      summary: {
        imported,
        updated,
        skipped,
        errors: errors.length,
        total: connections.length,
        skippedPreambleLines,
        parseDurationMs,
        upsertDurationMs,
        processingTimeMs: totalProcessingTimeMs,
      },
      errors: errors.slice(0, 20),
    });
  } catch (error) {
    console.error("CSV import error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
