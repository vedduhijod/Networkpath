import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY;

const genAI = apiKey && apiKey.trim() !== "" ? new GoogleGenerativeAI(apiKey) : null;

/**
 * Sanitize untrusted user input before placing in AI prompts
 */
function sanitizeInput(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .replace(/[\x00-\x1F\x7F]/g, "")
    .replace(/```/g, "'''")
    .trim();
}

export interface DraftIntroOptions {
  bridgeName: string;
  bridgeCompany?: string | null;
  bridgePosition?: string | null;
  bridgeRelationship?: string | null;
  bridgeNotes?: string | null;
  targetName: string;
  targetCompany: string;
  targetPosition?: string | null;
  contextNotes?: string | null;
}

export async function generateIntroDraft(
  options: DraftIntroOptions
): Promise<string> {
  const bridgeName = sanitizeInput(options.bridgeName);
  const bridgeCompany = sanitizeInput(options.bridgeCompany);
  const bridgePosition = sanitizeInput(options.bridgePosition);
  const bridgeRelationship = sanitizeInput(options.bridgeRelationship);
  const bridgeNotes = sanitizeInput(options.bridgeNotes);
  const targetName = sanitizeInput(options.targetName);
  const targetCompany = sanitizeInput(options.targetCompany);
  const targetPosition = sanitizeInput(options.targetPosition);
  const contextNotes = sanitizeInput(options.contextNotes);

  if (genAI) {
    const candidateModels = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-pro"];
    
    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });

        const prompt = `You are an expert professional networking assistant. Write a short, warm, and highly effective 3 to 5 sentence message that the user can send to their professional connection asking for an introduction to a target person.

CONTEXT DETAILS:
- Bridge Connection (Person being asked): ${bridgeName} ${bridgePosition ? `(${bridgePosition}${bridgeCompany ? ` at ${bridgeCompany}` : ""})` : ""}
- Relationship Context: ${bridgeRelationship || "Professional contact"}
${bridgeNotes ? `- Notes on Bridge Connection: ${bridgeNotes}` : ""}
- Target Person: ${targetName}
- Target Company: ${targetCompany}
${targetPosition ? `- Target Position: ${targetPosition}` : ""}
${contextNotes ? `- Why the user wants the intro: ${contextNotes}` : ""}

GUIDELINES:
- Keep the tone friendly, polite, and respectful of ${bridgeName}'s time.
- Make it easy for ${bridgeName} to say yes or forward the request.
- Keep it between 3 and 5 sentences.
- Do NOT include placeholder brackets like [Your Name] or subject lines. Return only the body text of the message ready to send.`;

        const result = await model.generateContent(prompt);
        const text = result.response.text().trim();
        if (text) {
          console.log(`[AI SUCCESS] Generated intro draft using Gemini model '${modelName}'`);
          return text;
        }
      } catch (err) {
        console.warn(`[AI WARN] Gemini model '${modelName}' call failed, trying next model:`, err);
      }
    }
  } else {
    console.log("[AI INFO] No GEMINI_API_KEY found in .env — using smart template generator.");
  }

  // Fallback template engine if GEMINI_API_KEY is not configured or fails
  const targetDesc = targetPosition
    ? `${targetName} (${targetPosition} at ${targetCompany})`
    : `${targetName} at ${targetCompany}`;

  const reasonClause = contextNotes
    ? `I'm reaching out because ${contextNotes.toLowerCase()}`
    : `I've been following their work at ${targetCompany} and would love to connect with them`;

  return `Hi ${bridgeName.split(" ")[0]}, I hope you're having a great week! ${reasonClause}. I noticed that you might be connected with ${targetDesc}. If you feel comfortable making a quick email introduction, I'd really appreciate it. No worries at all if now isn't a good time!`;
}

export interface ReconnectTipOptions {
  name: string;
  company?: string | null;
  position?: string | null;
  relationshipType?: string | null;
  notes?: string | null;
  daysSinceLastInteraction?: number | null;
}

export async function generateReconnectTip(
  options: ReconnectTipOptions
): Promise<string> {
  const name = sanitizeInput(options.name);
  const company = sanitizeInput(options.company);
  const position = sanitizeInput(options.position);
  const relationshipType = sanitizeInput(options.relationshipType);
  const notes = sanitizeInput(options.notes);
  const days = options.daysSinceLastInteraction;

  if (genAI) {
    const candidateModels = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-pro"];

    for (const modelName of candidateModels) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });

        const prompt = `Give a concise 1-2 sentence networking advice snippet suggesting how the user can check in with a connection they haven't spoken to in a while.

CONNECTION DETAILS:
- Name: ${name}
${company ? `- Company: ${company}` : ""}
${position ? `- Position: ${position}` : ""}
- Relationship Type: ${relationshipType || "Contact"}
${notes ? `- Previous Notes: ${notes}` : ""}
${days ? `- Days since last contact: ${days}` : ""}

Provide a warm, light touch check-in idea specific to their role or company. Keep it under 30 words.`;

        const result = await model.generateContent(prompt);
        const text = result.response.text().trim();
        if (text) {
          console.log(`[AI SUCCESS] Generated reconnect tip using Gemini model '${modelName}'`);
          return text;
        }
      } catch (err) {
        console.warn(`[AI WARN] Gemini model '${modelName}' call failed for reconnect tip:`, err);
      }
    }
  }

  // Fallback reconnect advice
  const firstName = name.split(" ")[0];
  if (company) {
    return `Reach out to ${firstName} to ask how things are going at ${company} or congratulate them on recent developments.`;
  }
  return `Send ${firstName} a quick message checking in on their recent projects and sharing a brief update on your end.`;
}
