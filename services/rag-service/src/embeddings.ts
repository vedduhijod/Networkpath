import { pipeline, env } from "@xenova/transformers";

// Disable remote loading security warnings in production/Docker
env.allowLocalModels = false;

let featureExtractorPromise: Promise<any> | null = null;

async function getExtractor() {
  if (!featureExtractorPromise) {
    console.log("[BGE EMBEDDING] Initializing Xenova/bge-base-en-v1.5 ONNX local embedding pipeline...");
    featureExtractorPromise = pipeline("feature-extraction", "Xenova/bge-base-en-v1.5", {
      quantized: true,
    });
  }
  return featureExtractorPromise;
}

/**
 * Generate a 768-dimensional normalized embedding vector using local Xenova/bge-base-en-v1.5 ONNX model.
 * @param text The input text string to embed.
 * @param isQuery Whether the text is a search query (applies BGE query instruction prefix).
 */
export async function generateEmbedding(text: string, isQuery = false): Promise<number[]> {
  const cleanText = text.trim();
  if (!cleanText) {
    return new Array(768).fill(0);
  }

  // BGE v1.5 instruction prefix strategy
  const inputText = isQuery
    ? `Represent this sentence for searching relevant passages: ${cleanText}`
    : cleanText;

  try {
    const extractor = await getExtractor();
    const output = await extractor(inputText, { pooling: "mean", normalize: true });

    if (output && output.data) {
      const vector = Array.from(output.data) as number[];
      if (vector.length === 768) {
        return vector;
      } else {
        throw new Error(`Expected 768-dim vector from bge-base-en-v1.5, got ${vector.length}`);
      }
    }
    throw new Error("Local BGE feature extractor returned invalid output");
  } catch (err: any) {
    console.error("[BGE EMBEDDING ERROR] Failed to generate local BGE vector:", err);
    throw new Error(`Local BGE embedding generation failed: ${err?.message || err}`);
  }
}
