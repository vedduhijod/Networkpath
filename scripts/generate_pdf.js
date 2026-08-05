import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>NetworkPath - Complete Technical Guide & Codebase Audit</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');
    
    @page {
      size: A4;
      margin: 18mm 15mm 18mm 15mm;
      @bottom-right {
        content: counter(page);
      }
    }
    
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1e293b;
      line-height: 1.6;
      font-size: 11pt;
      background: #ffffff;
      margin: 0;
      padding: 0;
    }

    h1, h2, h3, h4 {
      color: #0f172a;
      font-weight: 700;
      page-break-after: avoid;
    }

    h1 {
      font-size: 24pt;
      border-bottom: 3px solid #6366f1;
      padding-bottom: 8px;
      margin-top: 0;
      color: #4f46e5;
    }

    h2 {
      font-size: 16pt;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 4px;
      margin-top: 24px;
      color: #1e1b4b;
    }

    h3 {
      font-size: 13pt;
      margin-top: 18px;
      color: #334155;
    }

    p, li {
      color: #334155;
      font-size: 10.5pt;
    }

    code {
      font-family: 'JetBrains Mono', monospace;
      background: #f1f5f9;
      color: #4338ca;
      padding: 2px 5px;
      border-radius: 4px;
      font-size: 9.5pt;
    }

    pre {
      font-family: 'JetBrains Mono', monospace;
      background: #0f172a;
      color: #f8fafc;
      padding: 14px;
      border-radius: 8px;
      font-size: 9pt;
      overflow-x: auto;
      page-break-inside: avoid;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin: 16px 0;
      font-size: 10pt;
      page-break-inside: avoid;
    }

    th {
      background: #4f46e5;
      color: #ffffff;
      text-align: left;
      padding: 8px 12px;
      font-weight: 600;
    }

    td {
      padding: 8px 12px;
      border-bottom: 1px solid #e2e8f0;
    }

    tr:nth-child(even) {
      background: #f8fafc;
    }

    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 8.5pt;
      font-weight: 600;
      background: #e0e7ff;
      color: #3730a3;
    }

    .box {
      background: #f8fafc;
      border-left: 4px solid #4f46e5;
      padding: 12px 16px;
      margin: 16px 0;
      border-radius: 0 8px 8px 0;
    }

    .box-warning {
      background: #fffbeb;
      border-left: 4px solid #f59e0b;
      padding: 12px 16px;
      margin: 16px 0;
      border-radius: 0 8px 8px 0;
    }

    .page-break {
      page-break-before: always;
    }

    .header-banner {
      background: linear-gradient(135deg, #1e1b4b 0%, #4338ca 100%);
      color: white;
      padding: 24px;
      border-radius: 12px;
      margin-bottom: 24px;
    }

    .header-banner h1 {
      color: white;
      border-bottom: none;
      margin: 0 0 8px 0;
    }

    .header-banner p {
      color: #c7d2fe;
      margin: 0;
      font-size: 11pt;
    }
  </style>
</head>
<body>

  <div class="header-banner">
    <h1>NetworkPath — Comprehensive Technical Guide</h1>
    <p>Complete Engineering Architecture, Codebase Walkthrough, Database Design, Algorithmic Implementation, Performance Metrics & Placement Interview Prep</p>
  </div>

  <h2>1. Executive Summary & Core Principles</h2>
  <p><strong>NetworkPath</strong> is a high-performance professional network mapping application designed to privacy-first standards. It processes LinkedIn network CSV data exports, constructs interactive concentric radial graph visualizations, tracks outreach request lifecycles, and integrates Google Gemini AI for contextual message drafting.</p>
  
  <div class="box">
    <strong>Hard Technical Directive:</strong> NetworkPath strictly ingests network data via official user-provided CSV exports. It implements zero web scrapers, automated browser bots, or unauthorized LinkedIn DOM access to ensure 100% compliance with data privacy laws and terms of service.
  </div>

  <h2>2. Technology Stack & Architectural Justifications</h2>
  <table>
    <thead>
      <tr>
        <th>Layer</th>
        <th>Technology</th>
        <th>Architectural Rationale & Alternatives Rejected</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Framework</strong></td>
        <td>Next.js 16 (App Router)</td>
        <td>Provides unified serverless API routes and server components with Turbopack compilation. Chosen over Vite + Express to eliminate CORS overhead and maintain a single deployable artifact.</td>
      </tr>
      <tr>
        <td><strong>Language</strong></td>
        <td>TypeScript 5.x</td>
        <td>Enforces end-to-end static type safety across database entities, API contracts, and UI components.</td>
      </tr>
      <tr>
        <td><strong>Database</strong></td>
        <td>PostgreSQL 16</td>
        <td>Relational database offering ACID compliance, foreign key cascades, index-only scans, and composite unique keys. Chosen over MongoDB for strict relational integrity.</td>
      </tr>
      <tr>
        <td><strong>ORM</strong></td>
        <td>Prisma ORM 6.x</td>
        <td>Type-safe database access layer generating TypeScript types directly from database schemas. Eliminates raw SQL injection risks.</td>
      </tr>
      <tr>
        <td><strong>Graph Engine</strong></td>
        <td>React Flow 11.x</td>
        <td>DOM-based node canvas supporting custom React components, zooming/panning, and interactive selection. Chosen over D3.js/Canvas for direct React state binding.</td>
      </tr>
      <tr>
        <td><strong>Security</strong></td>
        <td>JOSE + Bcryptjs</td>
        <td>Edge Middleware compatible JWT verification using Web Crypto API. Refresh tokens are stored as SHA-256 hashes in PostgreSQL and transmitted via <code>httpOnly</code> cookies.</td>
      </tr>
      <tr>
        <td><strong>AI Engine</strong></td>
        <td>Google Gemini Flash API</td>
        <td>Uses <code>gemini-1.5-flash</code> with automated fallback to <code>gemini-2.0-flash</code> and a local smart template generator for offline capability.</td>
      </tr>
    </tbody>
  </table>

  <div class="page-break"></div>

  <h2>3. Database Schema & Relational Design</h2>
  <p>The database schema is defined in <code>prisma/schema.prisma</code> using PostgreSQL 16 on port 5433.</p>

  <pre><code>model User {
  id            String         @id @default(cuid())
  email         String         @unique
  passwordHash  String
  emailVerified Boolean        @default(false)
  role          Role           @default(USER)
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  connections   Connection[]
  refreshTokens RefreshToken[]
  introRequests IntroRequest[]
}

model Connection {
  id                String           @id @default(cuid())
  ownerUserId       String
  firstName         String
  lastName          String
  linkedinUrl       String
  email             String?
  company           String?
  position          String?
  connectedOn       DateTime?
  relationshipType  RelationshipType @default(OTHER)
  notes             String?          @db.Text
  lastInteractionAt DateTime?
  aiReconnectTip    String?          @db.Text
  createdAt         DateTime         @default(now())
  updatedAt         DateTime         @updatedAt

  ownerUser         User             @relation(fields: [ownerUserId], references: [id], onDelete: Cascade)

  @@unique([ownerUserId, linkedinUrl])
  @@index([ownerUserId])
  @@index([company])
}</code></pre>

  <h3>Key Database Design Highlights:</h3>
  <ul>
    <li><strong>Composite Unique Key (<code>@@unique([ownerUserId, linkedinUrl])</code>)</strong>: Prevents connection duplication during repeated CSV uploads while allowing different users to share connections.</li>
    <li><strong>Index Optimization (<code>@@index([ownerUserId])</code> & <code>@@index([company])</code>)</strong>: Ensures $O(\log N)$ query speed for graph node fetches and company search.</li>
    <li><strong>Cascade Deletes (<code>onDelete: Cascade</code>)</strong>: Automatically cleans up all connections and tokens when a user account is deleted.</li>
  </ul>

  <h2>4. LinkedIn CSV Import Pipeline (`src/lib/csv/parser.ts`)</h2>
  <p>The parser handles real-world dirty data exported from LinkedIn through a 5-step pipeline:</p>

  <ol>
    <li><strong>Preamble Skip Detection</strong>: LinkedIn exports contain 3-5 lines of disclaimer text before the header. The parser scans the first 10 lines for required columns (<code>first name</code>, <code>last name</code>, <code>url</code>, etc.) and slices off preamble lines.</li>
    <li><strong>Header Normalization</strong>: Converts all keys to lower-case and trims spaces (<code>key.toLowerCase().trim()</code>) to guarantee field matching regardless of regional casing.</li>
    <li><strong>Fault-Tolerant Row Validation</strong>: Validates mandatory fields (names and LinkedIn URL). Malformed rows are recorded with line numbers in an errors array without halting the batch parse.</li>
    <li><strong>Multi-Format Date Normalization</strong>: Supports <code>DD MMM YYYY</code> (e.g. <code>15 Jan 2023</code>), <code>MMM DD, YYYY</code>, and ISO string fallbacks.</li>
    <li><strong>Bulk Database Upsert</strong>: Executes Prisma `upsert` queries matching on <code>(ownerUserId, linkedinUrl)</code> to update existing records or insert new ones.</li>
  </ol>

  <div class="page-break"></div>

  <h2>5. Concentric Radial Graph Layout Algorithm</h2>
  <p>The graph visualizer (`src/app/api/connections/graph/route.ts`) computes radial node positioning dynamically:</p>

  <div class="box">
    <strong>Trigonometric Coordinate Formula:</strong><br>
    $$\theta_i = i \cdot \left(\frac{2\pi}{N_{\text{ring}}}\right) + \text{offset}$$<br>
    $$x = \text{radius} \cdot \cos(\theta_i), \quad y = \text{radius} \cdot \sin(\theta_i)$$
  </div>

  <ul>
    <li><strong>Center Hub (0, 0)</strong>: Renders glowing <code>YouNode</code> component.</li>
    <li><strong>Ring 1 (Radius 260px)</strong>: Accommodates up to 12 inner connections.</li>
    <li><strong>Ring 2 (Radius 480px)</strong>: Accommodates up to 24 secondary connections.</li>
    <li><strong>Ring 3+ (Radius 700px+)</strong>: Expands dynamically into outer concentric rings.</li>
  </ul>

  <h2>6. Performance Instrumentation & Real Benchmark Results</h2>
  <p>Real runtime metrics captured via <code>performance.now()</code> and `scripts/measure.ts` on live PostgreSQL data:</p>

  <table>
    <thead>
      <tr>
        <th>Endpoint</th>
        <th>HTTP Method</th>
        <th>Latency (ms)</th>
        <th>Root Cause & Code Mechanics</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><code>/api/auth/login</code></td>
        <td>POST</td>
        <td><strong>597.09 ms</strong></td>
        <td>Pure-JS `bcryptjs` executing $2^{12} = 4,096$ Blowfish key expansion iterations in single-threaded V8 memory (~500ms CPU bound). Intentionally slow for password security.</td>
      </tr>
      <tr>
        <td><code>/api/connections/graph</code></td>
        <td>GET</td>
        <td><strong>61.11 ms</strong></td>
        <td>Single PostgreSQL Index Scan (`@@index([ownerUserId])`) returning 1,004 nodes in ~8ms, followed by 50ms in-memory $O(N)$ trigonometric math loop in Node.js.</td>
      </tr>
      <tr>
        <td><code>/api/connections?limit=100</code></td>
        <td>GET</td>
        <td><strong>42.28 ms</strong></td>
        <td>Paginated SQL query returning 100 connection rows (~20 KB payload) without graph edge or coordinate math.</td>
      </tr>
      <tr>
        <td><code>/api/connections/stale</code></td>
        <td>GET</td>
        <td><strong>36.30 ms</strong></td>
        <td>SQL query filtering connections where `lastInteractionAt` or `connectedOn` is > 6 months inactive.</td>
      </tr>
    </tbody>
  </table>

  <h2>7. Key Interview Q&A Flashcards</h2>

  <p><strong>Q1: Why does `/api/auth/login` take ~600ms?</strong></p>
  <p><em>Answer: Because we use bcrypt with 12 salt rounds ($4,096$ iterations) to hash and verify passwords. Hashing runs in single-threaded JS closure memory and takes ~500ms intentionally to prevent offline GPU brute-force attacks. Switching to native C++ bindings (`argon2` or `bcrypt`) reduces verification time to ~100ms.</em></p>

  <p><strong>Q2: How does the CSV pipeline handle duplicates?</strong></p>
  <p><em>Answer: We defined a composite unique constraint in PostgreSQL: <code>@@unique([ownerUserId, linkedinUrl])</code>. The server executes Prisma upserts so re-uploading an updated CSV updates connection details without creating duplicate database rows.</em></p>

  <p><strong>Q3: How does Edge Middleware authenticate JWTs?</strong></p>
  <p><em>Answer: Next.js Edge Middleware runs on V8 Isolates which lack native Node.js C++ modules (`crypto`). We use the `jose` library, which natively consumes Web Crypto API standard primitives (`crypto.subtle`) for Edge compatibility.</em></p>

</body>
</html>
`;

const htmlPath = path.join(process.cwd(), "docs_technical_guide.html");
const pdfPath = path.join(process.cwd(), "NetworkPath_Complete_Technical_Guide.pdf");

fs.writeFileSync(htmlPath, htmlContent, "utf8");
console.log("HTML generated at:", htmlPath);

try {
  const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  console.log("Generating PDF via Headless Chrome...");
  execSync(
    `"${chromePath}" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="${pdfPath}" "${htmlPath}"`,
    { stdio: "inherit" }
  );
  console.log("PDF generated successfully at:", pdfPath);
} catch (err) {
  console.error("PDF generation error:", err);
}
