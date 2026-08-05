import { parse } from "csv-parse/sync";

export interface ParsedConnection {
  firstName: string;
  lastName: string;
  linkedinUrl: string;
  email: string | null;
  company: string | null;
  position: string | null;
  connectedOn: Date | null;
}

export interface ParseError {
  row: number;
  message: string;
}

export interface ParseResult {
  connections: ParsedConnection[];
  errors: ParseError[];
  skippedPreambleLines: number;
}

// LinkedIn CSV column headers (exact match)
const EXPECTED_HEADERS = [
  "first name",
  "last name",
  "url",
  "email address",
  "company",
  "position",
  "connected on",
];

/**
 * Parse a LinkedIn Connections.csv file.
 *
 * LinkedIn's export may include a few preamble lines of notes before
 * the real CSV header. This parser detects and skips those.
 */
export function parseLinkedInCSV(csvContent: string): ParseResult {
  const lines = csvContent.split("\n");
  const errors: ParseError[] = [];

  // Find the header row by looking for the expected column names
  let headerLineIndex = -1;
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const line = lines[i].toLowerCase().trim();
    if (
      EXPECTED_HEADERS.every(
        (header) => line.includes(header)
      )
    ) {
      headerLineIndex = i;
      break;
    }
  }

  if (headerLineIndex === -1) {
    return {
      connections: [],
      errors: [
        {
          row: 0,
          message:
            "Could not find LinkedIn CSV header row. Expected columns: First Name, Last Name, URL, Email Address, Company, Position, Connected On",
        },
      ],
      skippedPreambleLines: 0,
    };
  }

  // Parse from the header row onward
  const csvFromHeader = lines.slice(headerLineIndex).join("\n");

  let records: Record<string, string>[];
  try {
    records = parse(csvFromHeader, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch (err) {
    return {
      connections: [],
      errors: [
        {
          row: 0,
          message: `CSV parse error: ${err instanceof Error ? err.message : "Unknown error"}`,
        },
      ],
      skippedPreambleLines: headerLineIndex,
    };
  }

  const connections: ParsedConnection[] = [];

  for (let i = 0; i < records.length; i++) {
    const row = records[i];
    const rowNum = headerLineIndex + i + 2; // +2 for 1-indexed and header row

    // Normalize column names to lowercase for robust matching
    const normalizedRow: Record<string, string> = {};
    for (const [key, value] of Object.entries(row)) {
      normalizedRow[key.toLowerCase().trim()] = value;
    }

    const firstName = normalizedRow["first name"] || "";
    const lastName = normalizedRow["last name"] || "";
    const linkedinUrl = normalizedRow["url"] || "";
    const emailAddress = normalizedRow["email address"] || "";
    const company = normalizedRow["company"] || "";
    const position = normalizedRow["position"] || "";
    const connectedOnStr = normalizedRow["connected on"] || "";

    // Validate required fields
    if (!firstName && !lastName) {
      errors.push({ row: rowNum, message: "Missing both first and last name" });
      continue;
    }

    if (!linkedinUrl) {
      errors.push({ row: rowNum, message: `Missing LinkedIn URL for ${firstName} ${lastName}` });
      continue;
    }

    // Parse date (format: "DD MMM YYYY" e.g. "15 Jan 2023")
    let connectedOn: Date | null = null;
    if (connectedOnStr) {
      connectedOn = parseLinkedInDate(connectedOnStr);
      if (!connectedOn) {
        errors.push({
          row: rowNum,
          message: `Could not parse date "${connectedOnStr}" for ${firstName} ${lastName}`,
        });
        // Continue with null date rather than skipping
      }
    }

    connections.push({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      linkedinUrl: linkedinUrl.trim(),
      email: emailAddress.trim() || null,
      company: company.trim() || null,
      position: position.trim() || null,
      connectedOn,
    });
  }

  return {
    connections,
    errors,
    skippedPreambleLines: headerLineIndex,
  };
}

/**
 * Parse LinkedIn's date format: "DD MMM YYYY" (e.g., "15 Jan 2023")
 * Also handles "MMM DD, YYYY" and ISO formats as fallbacks.
 */
function parseLinkedInDate(dateStr: string): Date | null {
  const trimmed = dateStr.trim();

  // Try "DD MMM YYYY"
  const ddMmmYyyy = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/;
  const match1 = trimmed.match(ddMmmYyyy);
  if (match1) {
    const date = new Date(`${match1[2]} ${match1[1]}, ${match1[3]}`);
    if (!isNaN(date.getTime())) return date;
  }

  // Try "MMM DD, YYYY"
  const mmmDdYyyy = /^([A-Za-z]{3})\s+(\d{1,2}),?\s+(\d{4})$/;
  const match2 = trimmed.match(mmmDdYyyy);
  if (match2) {
    const date = new Date(`${match2[1]} ${match2[2]}, ${match2[3]}`);
    if (!isNaN(date.getTime())) return date;
  }

  // Fallback: try native Date parser
  const fallback = new Date(trimmed);
  if (!isNaN(fallback.getTime())) return fallback;

  return null;
}
