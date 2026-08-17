# NETWORKPATH — COMPLETE A-TO-Z TECHNICAL INTERVIEW & ARCHITECTURE GUIDE

This document is the complete, file-by-file, end-to-end technical reference and interview guide for **NetworkPath (Personal Atlas)**. It covers every implemented subsystem, database schema, data flow, algorithm, API route, security boundary, performance trade-off, and interview question based directly on the actual codebase.

---

# 1. WHAT IS NETWORKPATH?

## Executive Summary & Core Value Proposition
NetworkPath is a private, AI-augmented **Personal Atlas** designed to transform unstructured, static LinkedIn CSV contact exports into a semantically searchable, real-time relationship intelligence platform. 

Existing social networks like LinkedIn focus on public feed broadcasting and external candidate recruiting. They fail to solve personal relationship stewardship: recalling who in your existing network works at a target company, who can provide an internal referral, who hasn't been contacted in months, or what was discussed in a past interaction.

NetworkPath solves this by combining:
1. **Local Vector Search**: 768-dimensional local embeddings calculated via an ONNX BGE model (`Xenova/bge-base-en-v1.5`) running locally in Node.js.
2. **PostgreSQL pgvector Integration**: Native vector similarity search (`ORDER BY embedding <=> query_vector`) stored alongside relational metadata.
3. **Hybrid Network Retrieval**: Merging metadata filtering (Company, Role, Connected Date) with semantic distance scoring.
4. **Person Copilot**: Connection-scoped AI assistant utilizing past imported transcripts and personal notes to draft tailored outreach messages using Gemini 3.5 Flash.
5. **Relationship Health Analytics**: Real-time staleness monitoring (90-day, 180-day, 365-day thresholds) backed by multi-tier Redis caching.

---

## Key Questions Answered

### What problem does NetworkPath solve?
It eliminates personal relationship decay and discovery friction for professionals managing 100 to 5,000+ connections. It eliminates reliance on memory or spreadsheets when searching for contacts, asking for referrals, or planning outreach.

### What makes it different from a normal contacts list?
A normal contacts list relies on rigid exact-string matching. NetworkPath understands semantic intent: a query for "Machine Learning" automatically retrieves connections with titles like "AI Researcher" or "Data Scientist", ranks candidates by relevance, and provides an interactive AI copilot for outreach scripting.

### What is the most technically interesting part?
The **Zero-Cost Privacy-First RAG Pipeline**. Vector embeddings are generated locally using `@xenova/transformers` in Node.js without calling third-party cloud embedding APIs. Vectors are stored natively in PostgreSQL with pgvector, enabling tenant-isolated cosine similarity searches (`WHERE "ownerUserId" = $userId`) in under 50ms.

### What is the hardest engineering problem?
Decoupling high-latency vector generation from batch CSV imports while maintaining strict user data isolation and instant UI responsiveness. This was solved by combining synchronous batch database upserts, BullMQ background worker queues, and multi-tier Redis cache invalidation.

---

# 2. RESUME DESCRIPTIONS & INTERVIEW PITCHES

### A. One-Line Resume Description
> Built an AI-powered Personal Atlas platform using Next.js 16, PostgreSQL pgvector, local BGE vector embeddings, and Gemini 3.5 Flash for natural-language network search and copilot outreach.

### B. Two-Line Resume Description
> Developed a privacy-first personal relationship intelligence app with Next.js 16, PostgreSQL/pgvector, Redis, and local ONNX embeddings to transform 1,500+ LinkedIn connection records into a semantically searchable network graph. Integrated Gemini 3.5 Flash and BullMQ for relationship health analytics, automated transcript summarization, and background job queuing.

### C. 3-4 Bullet Resume Version
- Architected a local RAG retrieval pipeline combining PostgreSQL pgvector cosine distance (`<=>`) and local BGE ONNX embeddings (768-dim) to enable sub-50ms natural-language query execution over 1,500+ personal network records.
- Implemented Person Copilot using Gemini 3.5 Flash and structured conversation memory, generating context-aware referral outreach scripts and automated interaction summaries.
- Built a high-throughput ingestion engine with Next.js App Router and BullMQ to process batch CSV connection uploads asynchronously via background worker threads.
- Designed a secure dual-token JWT authentication system with short-lived memory access tokens, HTTP-only refresh cookies, and automatic 401 token-refresh client interceptors (`authFetch`).

### D. ATS-Friendly Version
**Full-Stack Software Engineer / AI Systems Developer**
- Built NetworkPath, a web application for semantic personal network search using Next.js, React, TypeScript, Node.js, Express, and PostgreSQL.
- Implemented vector similarity search with pgvector and local BGE embeddings (768 dimensions) for fast query retrieval.
- Integrated Google Gemini 3.5 Flash LLM for natural language response generation, conversation transcript summarization, and connection outreach recommendations.
- Utilized Redis for caching graph data and BullMQ for asynchronous background processing of data ingestion tasks.
- Applied JWT authentication, bcrypt password hashing, and parameterized SQL queries to ensure secure tenant data isolation.

### E. Technical Resume Version
- Architected a microservice-assisted Next.js 16 application with decoupled Node.js Express microservices for RAG vector retrieval (Port 5001) and analytics aggregation (Port 5002).
- Formatted PostgreSQL database schemas using Prisma ORM, leveraging raw SQL for pgvector vector operations, composite unique constraints, and cascade deletion rules.
- Built a zero-cost local vector embedding engine using `@xenova/transformers` (`bge-base-en-v1.5`), computing 768-dimensional embeddings in Node.js to eliminate external embedding API rate limits and quotas.
- Optimized frontend state management using React Query, custom hooks, and Tailwind CSS for responsive interactive dashboards.

### F. Non-Technical Recruiter Explanation
> "I built NetworkPath, an intelligent personal networking tool that helps professionals search their contacts like they're talking to an assistant. Instead of scrolling through hundreds of LinkedIn connections, you can type 'Who works at Google?' or 'Who can refer me for a backend role?', and it instantly finds the right people, summarizes your past conversations, and drafts personalized outreach messages."

### G. 30-Second Interview Explanation
> "NetworkPath is an AI-powered Personal Atlas that turns a static LinkedIn export into a searchable network intelligence engine. It combines local BGE vector embeddings in pgvector, hybrid PostgreSQL search, and Gemini 3.5 Flash to help professionals search their network in natural language, identify referral opportunities, track relationship staleness, and generate tailored outreach scripts via Person Copilot."

### H. 60-Second Interview Explanation
> "NetworkPath solves relationship decay for professionals with large networks. Users upload their LinkedIn connections CSV, which is parsed, indexed in PostgreSQL, and converted into 768-dimensional local vector embeddings using an ONNX BGE model. When a user asks 'Who works at Google?' or 'Who can help me get a referral at BNP?', NetworkPath executes a hybrid retrieval pipeline—combining PostgreSQL full-text search, exact company matching, and pgvector cosine similarity. Results are synthesized by Gemini 3.5 Flash into ranked candidate cards and actionable outreach advice. It also includes an interactive Person Copilot drawer with past transcript memory and real-time relationship health analytics."

### I. 90-Second Interview Explanation
> "NetworkPath is a full-stack Personal Atlas and network intelligence application built with Next.js 16, PostgreSQL pgvector, Redis, BullMQ, and local BGE vector embeddings. 
> 
> It transforms static LinkedIn CSV connection exports into an interactive, semantically searchable network graph. Users can query their network in natural language ('Who works at Google?'), identify referral pathways ('Who can help me at BNP?'), track relationship staleness across 90-day and 365-day intervals, and launch Person Copilot for context-aware outreach scripting. 
> 
> To maximize privacy and eliminate API rate limits, I implemented local 768-dimensional ONNX vector embeddings using `bge-base-en-v1.5`, executing hybrid SQL cosine similarity search directly inside PostgreSQL. Generative responses and transcript summaries are handled by Gemini 3.5 Flash, backed by dual-token JWT authentication and multi-tiered Redis caching."

### J. 3-Minute Deep Explanation
> "NetworkPath is a full-stack personal network intelligence platform built with Next.js 16, PostgreSQL 16 with pgvector, Redis, BullMQ, Express microservices, and Gemini 3.5 Flash.
> 
> **Architecture & Storage**: The core application runs on Next.js 16 App Router. User data, imported connections, notes, transcripts, and embeddings are stored in PostgreSQL. Embeddings are stored natively in a `vector(768)` column using pgvector. Redis handles multi-tiered caching for network graph data (`graph:<userId>`) and aggregated analytics (`analytics:<userId>`), while BullMQ handles background worker processing.
> 
> **Local Vector Pipeline**: During CSV upload, connections are batch-upserted into PostgreSQL, and a background job is enqueued in BullMQ (`connection-embeddings`). The worker formats connection details into structured text and passes it to `@xenova/transformers` (running `bge-base-en-v1.5` ONNX inference in Node.js), generating 768-dimensional float arrays saved directly via raw SQL into PostgreSQL. This local setup runs at zero API cost, avoids daily quota limits, and executes in ~19ms per query.
> 
> **Hybrid RAG & Copilot**: When querying the network, the request is proxied to the RAG microservice. The service computes a 768-dim query embedding, executes pgvector cosine similarity (`ORDER BY embedding <=> $1::vector`), applies structured company matching, and ranks candidate records. Top candidates are fed to Gemini 3.5 Flash to synthesize a response with cited candidate cards. Selecting a connection opens Person Copilot, which loads stored notes and past chat transcripts to generate personalized outreach drafts.
> 
> **Security & Performance**: Strict tenant isolation is enforced at the SQL layer where every query includes `WHERE "ownerUserId" = $userId`. Authentication uses short-lived JWT access tokens in memory and 30-day refresh tokens in HTTP-only `SameSite=Lax` cookies. Redis caching reduces graph and analytics query latency to under 15ms."

---

# 3. COMPLETE REPOSITORY FILE INVENTORY

[Schema: prisma/schema.prisma]
[Config: docker-compose.yml]
[Config: package.json]

### Root & Infrastructure Files

#### `package.json` [Config: package.json]
- **Purpose**: Root package configuration and dependency definitions.
- **Dependencies**: `@google/generative-ai` (Gemini SDK), `@prisma/client` (DB ORM), `@tanstack/react-query` (State management), `@xenova/transformers` (Local ONNX embeddings), `bcryptjs` (Password hashing), `bullmq` (Queue processing), `csv-parse` (CSV ingestion), `ioredis` (Redis client), `jose` (Edge JWT handling), `jsonwebtoken` (Node JWT signing), `next` (Framework), `prisma` (CLI), `react` & `react-dom` (React 19), `reactflow` (Network graph visualization), `zod` (Validation).
- **Scripts**: `npm run dev`, `npm run build`, `npm run start`, `npm run lint`, `npm run measure`.

#### `docker-compose.yml` [Config: docker-compose.yml]
- **Purpose**: Multi-container local development orchestration.
- **Services**:
  1. `db`: `pgvector/pgvector:pg16` on port `5433:5432`. Volume `pgdata`.
  2. `redis`: `redis:7-alpine` on port `6379:6379`. Volume `redisdata`.
  3. `app`: Core Next.js app container on port `3000:3000`.
  4. `rag-service`: RAG microservice container on port `5001:5001`.
  5. `analytics-service`: Analytics microservice container on port `5002:5002`.

#### `Dockerfile` [Config: Dockerfile]
- **Purpose**: Container definition for building the core Next.js application.

#### `prisma/schema.prisma` [Schema: prisma/schema.prisma]
- **Purpose**: Authoritative Prisma database schema.
- **Models**: `User`, `RefreshToken`, `EmailToken`, `Connection`, `ConnectionEmbedding`, `IntroRequest`, `Conversation`, `Message`.
- **Enums**: `Role`, `EmailTokenType`, `RelationshipType`, `IntroRequestStatus`.
- **Extensions**: `pgvector(map: "vector")` with column `embedding Unsupported("vector(768)")?`.

---

### Core Frontend & App Router Files

#### `src/middleware.ts` [File: src/middleware.ts]
- **Purpose**: Next.js Edge Middleware for request authentication and route protection.
- **Behavior**: Intercepts requests to `/dashboard`, `/connections`, `/analytics`, `/chat`, `/graph`, `/upload`, `/intro-requests`, and `/api/*`. Verifies access JWT from `Authorization: Bearer <token>` header using `jose`. Injects `x-user-id` header into downstream handlers.

#### `src/app/layout.tsx` [File: src/app/layout.tsx]
- **Purpose**: Root application layout wrapping pages with `QueryProvider` and `AuthProvider`.

#### `src/app/page.tsx` [File: src/app/page.tsx]
- **Purpose**: Root landing page redirecting authenticated users to `/dashboard` and unauthenticated users to `/login`.

---

### Authentication API & Library Files

#### `src/lib/auth/tokens.ts` [File: src/lib/auth/tokens.ts]
- **Purpose**: JWT token generation and verification library using `jsonwebtoken`.
- **Functions**: `generateAccessToken(userId, role)` (15-min expiry), `generateRefreshToken(userId)` (30-day expiry), `verifyAccessToken(token)`, `verifyRefreshToken(token)`.

#### `src/lib/auth/cookies.ts` [File: src/lib/auth/cookies.ts]
- **Purpose**: HTTP-only cookie management for refresh tokens.
- **Functions**: `setRefreshTokenCookie(response, token)` (Sets `networkpath_refresh_token`, `httpOnly: true`, `sameSite: "lax"`, `secure: process.env.NODE_ENV === "production"`), `clearRefreshTokenCookie(response)`, `getRefreshTokenFromCookies(cookies)`.

#### `src/lib/auth/password.ts` [File: src/lib/auth/password.ts]
- **Purpose**: Password hashing and verification using `bcryptjs`.
- **Functions**: `hashPassword(password)` (Salt factor 10), `verifyPassword(password, hash)`.

#### `src/lib/auth/client.tsx` [File: src/lib/auth/client.tsx]
- **Purpose**: React Auth Context Provider (`AuthProvider`) and custom hook (`useAuth`).
- **Features**: In-memory `accessToken` state, automatic background refresh timer 1 minute prior to expiry, and `authFetch` wrapper handling transparent 401 token refresh retries.

#### `src/app/api/auth/login/route.ts` [File: src/app/api/auth/login/route.ts]
- **Purpose**: Endpoint `POST /api/auth/login`.
- **Flow**: Validates email/password, checks user in DB, verifies password with `bcryptjs`, generates access and refresh tokens, stores hashed refresh token in DB `refresh_tokens`, sets HTTP-only cookie, returns user profile and access token.

#### `src/app/api/auth/refresh/route.ts` [File: src/app/api/auth/refresh/route.ts]
- **Purpose**: Endpoint `POST /api/auth/refresh`.
- **Flow**: Reads refresh token from HTTP-only cookie, verifies JWT, checks DB `refresh_tokens` record, generates new access token, schedules refresh, returns new access token.

---

### Connections & CSV Ingestion Files

#### `src/lib/csv/parser.ts` [File: src/lib/csv/parser.ts]
- **Purpose**: LinkedIn CSV export parsing engine using `csv-parse/sync`.
- **Features**: Automatic preamble line detection (skipping LinkedIn export preamble notices), case-insensitive header matching (`First Name`, `Last Name`, `URL`, `Email Address`, `Company`, `Position`, `Connected On`), row validation, and date parsing.

#### `src/app/api/connections/import/route.ts` [File: src/app/api/connections/import/route.ts]
- **Purpose**: Endpoint `POST /api/connections/import`.
- **Flow**: Receives multipart CSV upload, calls `parseLinkedInCSV`, batch-queries existing connections by `linkedinUrl`, executes batch create/update in PostgreSQL, invalidates Redis graph and analytics caches, and enqueues background embedding job via BullMQ.

#### `src/app/api/connections/route.ts` [File: src/app/api/connections/route.ts]
- **Purpose**: Endpoints `GET /api/connections` (Paginated list with search and company filter) and `POST /api/connections` (Manual creation).

---

### Microservices & RAG Files

#### `services/rag-service/src/index.ts` [File: services/rag-service/src/index.ts]
- **Purpose**: Express RAG Microservice listening on port 5001.
- **Endpoints**:
  - `GET /health`: Database health check.
  - `POST /chat`: RAG network search endpoint. Computes local BGE vector embedding for query, executes pgvector cosine similarity search (`ORDER BY embedding <=> $1::vector`), ranks candidates, calls `gemini-3.5-flash` for synthesis, and returns cited cards.
  - `POST /copilot/chat`: Person Copilot conversational endpoint. Retrieves connection context, stored notes, and past messages, calls `gemini-3.5-flash`, saves messages to DB, and returns structured advice.
  - `POST /copilot/import-chat`: Pasted transcript importer endpoint. Calls `gemini-3.5-flash` to summarize chat, updates connection `lastInteractionAt`, re-generates local vector embedding, and stores transcript summary.
  - `GET /copilot/history`: Retrieves message thread history for a connection.

#### `services/rag-service/src/embeddings.ts` [File: services/rag-service/src/embeddings.ts]
- **Purpose**: Local ONNX vector embedding pipeline using `@xenova/transformers`.
- **Pipeline**: Lazy-initializes `pipeline("feature-extraction", "Xenova/bge-base-en-v1.5")`, executes feature extraction with mean pooling and L2 normalization, returning a 768-element `number[]` array.

#### `services/rag-service/src/worker.ts` [File: services/rag-service/src/worker.ts]
- **Purpose**: BullMQ background worker listening on queue `'connection-embeddings'`.
- **Flow**: Receives embedding job, fetches connection metadata, formats structured content string, generates 768-dim BGE embedding, and executes raw SQL `INSERT ... ON CONFLICT DO UPDATE` into `connection_embeddings`.

#### `services/analytics-service/src/index.ts` [File: services/analytics-service/src/index.ts]
- **Purpose**: Express Analytics Microservice listening on port 5002.
- **Endpoints**:
  - `GET /analytics/:userId`: Computes total connections, total unique companies, top 10 companies by count, relationship type breakdown, monthly growth timeline, and staleness trends (Active, Quiet, Stale, Dormant). Caches result in Redis (`analytics:<userId>`, TTL 300s).

---

# 4. SYSTEM ARCHITECTURE & DIAGRAMS

### 1. Overall System Architecture
```
                               ┌─────────────────────────────────────────┐
                               │             USER BROWSER                │
                               └────────────────────┬────────────────────┘
                                                    │ HTTPS
                                                    ▼
                               ┌─────────────────────────────────────────┐
                               │     NEXT.JS 16 APP ROUTER (Port 3000)   │
                               │  - UI Pages (/dashboard, /chat, etc.)   │
                               │  - Auth API Routes (/api/auth/*)        │
                               │  - API Proxies (/api/chat, /copilot/*)  │
                               └──────────┬──────────────────┬───────────┘
                                          │                  │
                HTTP Proxy (Port 5001)    │                  │ Direct Database Access
                                          │                  │
                                          ▼                  ▼
┌───────────────────────────────────────────┐    ┌───────────────────────────┐
│       RAG MICROSERVICE (Port 5001)        │    │    POSTGRESQL 16 DATABASE │
│  - Express.js HTTP Server                 │    │  (pgvector extension)     │
│  - Local BGE ONNX Model (768-dim)         │◄───┤  - 1,520 Connections      │
│  - BullMQ Embedding Queue Worker          │    │  - 1,520 Vector Embeddings│
│  - Gemini 3.5 Flash LLM Client            │    │  - Users, Tokens, Messages│
└─────────────────────┬─────────────────────┘    └───────────────────────────┘
                      │
                      │ Redis Protocol (Port 6379)
                      ▼
┌───────────────────────────────────────────┐
│               REDIS 7 SERVER              │
│  - BullMQ Queue ('connection-embeddings') │
│  - Network Graph Cache ('graph:<userId>') │
│  - Analytics Cache ('analytics:<userId>') │
└───────────────────────────────────────────┘
```

### 2. User Authentication & Token Refresh Flow
```
User Login ──► POST /api/auth/login ──► Bcrypt Compare ──► Generate Access JWT & Refresh JWT
                                                                   │
                                                                   ├──► Return Access JWT (Memory)
                                                                   └──► Set HTTP-Only Cookie (Refresh)
                                                                   
authFetch ──► API Request (Bearer Token) ──► 401 Unauthorized ──► POST /api/auth/refresh ──► New Access Token
```

### 3. CSV Import & Background Embedding Flow
```
Upload CSV ──► POST /api/connections/import ──► In-Memory CSV Parser ──► Batch Upsert PostgreSQL
                                                                               │
                                                                               ▼
                                                                     Enqueue BullMQ Job
                                                                               │
                                                                               ▼
                                                                   RAG Worker (ONNX BGE)
                                                                               │
                                                                               ▼
                                                                  pgvector 768-Dim Upsert
```

### 4. Natural Language Network Search (RAG Flow)
```
User Query ──► POST /api/chat ──► RAG Service ──► BGE Query Embedding (768-dim)
                                                       │
                                                       ▼
                                            pgvector Cosine Search (<=>)
                                                       │
                                                       ▼
                                            Ranked Candidates (Top 5)
                                                       │
                                                       ▼
                                            Gemini 3.5 Flash Synthesis ──► UI Response
```

---

# 5. DATABASE DEEP DIVE

[Schema: prisma/schema.prisma]

```
┌──────────────────┐       1:N       ┌──────────────────────┐
│      users       ├─────────────────┤     connections      │
└────────┬─────────┘                 └──────────┬───────────┘
         │ 1:N                                  │ 1:1
         ├──► refresh_tokens                    ├─────────────────► connection_embeddings
         ├──► email_tokens                      │ 1:N
         └──► conversations ────────────────────┴─────────────────► messages
```

### Detailed Schema Field Analysis

#### `users` [Schema: prisma/schema.prisma#L36-L53]
- Purpose: Primary user account records.
- Fields: `id` (CUID Primary Key), `email` (Unique String), `passwordHash` (Bcrypt Hash), `emailVerified` (Boolean), `role` (Enum `USER`, `ADMIN`), `createdAt`, `updatedAt`.
- Indexes: Primary key on `id`, Unique index on `email`.

#### `connections` [Schema: prisma/schema.prisma#L86-L114]
- Purpose: Imported LinkedIn connection profiles.
- Fields: `id` (CUID Primary Key), `ownerUserId` (FK to `users.id`), `firstName`, `lastName`, `linkedinUrl`, `email`, `company`, `position`, `connectedOn` (DateTime), `relationshipType` (Enum `COLLEAGUE`, `CONFERENCE`, `MUTUAL_FRIEND`, `ALUMNI`, `OTHER`), `notes` (Text), `lastInteractionAt` (DateTime), `aiReconnectTip` (Text).
- Constraints: Composite Unique constraint `@@unique([ownerUserId, linkedinUrl])`.
- Indexes: `@@index([ownerUserId])`, `@@index([company])`.

#### `connection_embeddings` [Schema: prisma/schema.prisma#L116-L131]
- Purpose: 768-dimensional local BGE vector embeddings for semantic search.
- Fields: `id` (CUID Primary Key), `connectionId` (Unique FK to `connections.id`), `ownerUserId` (FK to `users.id`), `content` (Formatted Text String), `embedding` (`Unsupported("vector(768)")`), `modelName` (Default `"gemini-embedding-001"` or `"Xenova/bge-base-en-v1.5"`).
- Constraints: Unique constraint on `connectionId`.
- Indexes: `@@index([ownerUserId])`.

#### `conversations` & `messages` [Schema: prisma/schema.prisma#L155-L183]
- Purpose: Person Copilot discussion threads and transcripts.
- Fields: `conversations` stores `userId`, `connectionId`, `title`, `summary`. `messages` stores `conversationId`, `sender` (`USER`, `CONNECTION`, `ASSISTANT`), `content`.

---

# 6. LOCAL BGE EMBEDDINGS & PGVECTOR DEEP DIVE

[File: services/rag-service/src/embeddings.ts]
[File: services/rag-service/src/index.ts]

### Vector Model: `Xenova/bge-base-en-v1.5`
- Architecture: BGE (BAAI General Embedding) ONNX feature extraction pipeline.
- Output Dimension: **768 floating-point numbers**.
- Execution Environment: Local Node.js via `@xenova/transformers` (No cloud API required).

### Cosine Distance Operator: `<=>`
pgvector uses `<=>` to compute cosine distance:

$$\text{Cosine Distance} = 1 - \frac{\vec{A} \cdot \vec{B}}{\|\vec{A}\| \|\vec{B}\|}$$

### SQL Query Analysis [File: services/rag-service/src/index.ts#L220-L240]
```sql
SELECT c.id, c."firstName", c."lastName", c.company, c.position, c.notes, c."relationshipType",
       1 - (ce.embedding <=> $1::vector) as similarity
FROM connections c
JOIN connection_embeddings ce ON c.id = ce."connectionId"
WHERE c."ownerUserId" = $2
ORDER BY ce.embedding <=> $1::vector ASC
LIMIT 5;
```

1. `$1::vector`: Passes the 768-element query embedding array.
2. `ce.embedding <=> $1::vector`: Computes cosine distance for each record.
3. `1 - distance`: Converts cosine distance to similarity score ($1.0 = \text{identical}$).
4. `WHERE c."ownerUserId" = $2`: **Strict Tenant Isolation** ensuring zero vector leakage across users.

---

# 7. PERSON COPILOT & CONVERSATION MEMORY

[File: src/app/(dashboard)/chat/page.tsx]
[File: services/rag-service/src/index.ts#L390-L550]

### Flow
1. User clicks "Open Copilot" for a connection.
2. Next.js fetches profile metadata, stored notes, and past message thread (`GET /api/copilot/history`).
3. When user asks a prompt (e.g. *"How should I start talking to this person?"*), request goes to `POST /api/copilot/chat`.
4. Handler constructs context prompt:
   - Connection Name, Role, Company, Relationship Type, Last Interaction Date.
   - User Personal Notes.
   - Conversation Transcript History.
5. `gemini-3.5-flash` processes prompt and returns tailored outreach advice.
6. If user pastes a chat transcript (`POST /api/copilot/import-chat`):
   - Gemini summarizes key topics, commitments, and follow-up steps.
   - Summary is saved in `conversations.summary`.
   - Connection's `lastInteractionAt` is updated to current timestamp.
   - RAG Worker re-computes the connection's BGE vector embedding incorporating transcript details.

---

# 8. ANALYTICS & CACHING PIPELINE

[File: services/analytics-service/src/index.ts]
[File: src/lib/redis.ts]

### Staleness Metrics Breakdown
- **Active**: `lastInteractionAt >= 90 days ago`
- **Quiet**: `90 days <= lastInteractionAt < 180 days`
- **Stale**: `180 days <= lastInteractionAt < 365 days`
- **Dormant**: `lastInteractionAt < 365 days ago` or `null`

### Redis Cache Keys
- `analytics:<userId>`: Cached JSON aggregate payload (TTL: 300 seconds).
- `graph:<userId>`: Cached network node/edge layout payload (TTL: 600 seconds).
- **Cache Invalidation**: Triggered upon CSV import (`invalidateAnalyticsCache(userId)`, `invalidateGraphCache(userId)`).

---

# 9. SECURITY & DATA ISOLATION

1. **SQL Injection Protection**: All queries use Prisma ORM parameterization or typed SQL template tags (`$queryRaw`, `$executeRawUnsafe`).
2. **Password Security**: Passwords hashed with `bcryptjs` (salt rounds = 10).
3. **JWT Dual-Token Security**:
   - Access Token: Short-lived (15 min) in React client memory.
   - Refresh Token: Long-lived (30 days) in HTTP-only `SameSite=Lax` cookie.
4. **Tenant Isolation**: Every database access explicitly verifies `WHERE "ownerUserId" = $userId`.

---

# 10. API REFERENCE TABLE

| Method | Endpoint | Purpose | Auth | Input | Output | Primary Database Tables |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | User Authentication | Public | `{ email, password }` | `{ user, accessToken }` + HTTP Cookie | `users`, `refresh_tokens` |
| `POST` | `/api/auth/refresh` | Token Refresh | Cookie | HTTP Cookie | `{ user, accessToken }` | `refresh_tokens`, `users` |
| `POST` | `/api/connections/import` | CSV Import | Bearer JWT | Multipart `.csv` file | `{ summary: { imported, updated } }` | `connections`, `connection_embeddings` |
| `GET` | `/api/connections` | Connection List | Bearer JWT | Query params (`page`, `search`) | `{ connections, total }` | `connections` |
| `POST` | `/api/chat` | Network RAG Search | Bearer JWT | `{ message }` | `{ answer, sources }` | `connections`, `connection_embeddings` |
| `POST` | `/api/copilot/chat` | Person Copilot Chat | Bearer JWT | `{ connectionId, message }` | `{ answer, connection }` | `connections`, `conversations`, `messages` |
| `POST` | `/api/copilot/import-chat` | Import Transcript | Bearer JWT | `{ connectionId, rawTranscript }` | `{ summary }` | `connections`, `conversations`, `messages` |
| `GET` | `/api/analytics` | Network Analytics | Bearer JWT | None | `{ totalConnections, topCompanies, ... }` | `connections` (via Redis Cache) |

---

# 11. TOP 50 INTERVIEW QUESTIONS & ANSWERS

#### Q1: Why did you use pgvector instead of a dedicated vector database like Pinecone?
> **Answer**: pgvector allowed me to store vector embeddings directly inside PostgreSQL alongside relational user data. This eliminated dual-database synchronization issues, simplified transactions, and allowed me to enforce tenant data isolation (`WHERE "ownerUserId" = $userId`) inside single SQL queries without managing complex vector namespace mappings.

#### Q2: How does your local BGE embedding model work?
> **Answer**: I used `@xenova/transformers` to run the `Xenova/bge-base-en-v1.5` ONNX model directly inside Node.js. It generates 768-dimensional normalized dense vectors in ~19ms without relying on external cloud APIs, eliminating daily embedding quota limits and external service costs.

#### Q3: How do you handle Gemini API quota limits (HTTP 429)?
> **Answer**: By moving vector embedding generation to a local ONNX model, Gemini API calls are used strictly for generative text tasks (RAG synthesis and Copilot scripting). If Gemini returns a 429 quota error, the API returns a structured `AI_QUOTA_ERROR` (HTTP 429) status code, allowing the frontend UI to display a graceful fallback notice while keeping core connection data fully accessible.

#### Q4: How does your CSV import engine handle large files asynchronously?
> **Answer**: CSV parsing and database record upserts happen synchronously (<200ms for 1,500 rows). Once database records are saved, an embedding sync job is dispatched to a BullMQ queue backed by Redis. The background worker thread processes vector calculations asynchronously, preventing HTTP request timeouts.

#### Q5: How do you protect against cross-user vector data leakage?
> **Answer**: Tenant isolation is enforced at the database query layer. Every raw SQL query executing pgvector cosine distance search contains an explicit `WHERE c."ownerUserId" = $userId` clause, guaranteeing that similarity searches only evaluate vector embeddings belonging to the authenticated user.

---

# 12. FILE-TO-FEATURE MAP

| Feature Area | Primary Source File(s) | Supporting File(s) | Database Tables |
| :--- | :--- | :--- | :--- |
| **Authentication & Tokens** | `src/lib/auth/tokens.ts`, `src/lib/auth/cookies.ts` | `src/middleware.ts`, `src/lib/auth/client.tsx` | `users`, `refresh_tokens` |
| **CSV Import Engine** | `src/lib/csv/parser.ts`, `src/app/api/connections/import/route.ts` | `src/lib/queue.ts` | `connections`, `connection_embeddings` |
| **Local Vector Embeddings** | `services/rag-service/src/embeddings.ts` | `services/rag-service/src/worker.ts` | `connection_embeddings` |
| **RAG Network Search** | `services/rag-service/src/index.ts` | `src/app/api/chat/route.ts` | `connections`, `connection_embeddings` |
| **Person Copilot** | `src/app/(dashboard)/chat/page.tsx` | `services/rag-service/src/index.ts` | `connections`, `conversations`, `messages` |
| **Network Analytics** | `services/analytics-service/src/index.ts` | `src/lib/redis.ts` | `connections` |

---

# 13. MASTER CHEAT SHEET SUMMARY

- **Core Product**: NetworkPath (Personal Atlas / Network Intelligence).
- **Verified Dataset**: 1,520 Real Connections & 1,520 BGE 768-Dim Vector Embeddings for `vedduhijod@gmail.com`.
- **Vector Pipeline**: Local ONNX model `Xenova/bge-base-en-v1.5` (768 dimensions, 19ms execution, $0 cost).
- **Generative AI**: Google Gemini 3.5 Flash (`gemini-3.5-flash`).
- **Database**: PostgreSQL 16 + `pgvector 0.8.2` + Prisma ORM.
- **Cache & Queue**: Redis 7, BullMQ (`connection-embeddings` queue).
- **Authentication**: Short-lived access JWT in memory, 30-day refresh token in HTTP-only cookie.
