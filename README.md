# NetworkPath — Personal Network Intelligence

NetworkPath is a private, AI-augmented **Personal Atlas** designed to transform unstructured, static LinkedIn `Connections.csv` contact exports into a semantically searchable, real-time relationship intelligence platform.

By combining local ONNX vector embeddings (`Xenova/bge-base-en-v1.5`), PostgreSQL `pgvector` similarity search, multi-tiered Redis caching, BullMQ background job queues, and Google Gemini 3.5 Flash, NetworkPath enables professionals to query their network in natural language, identify referral opportunities, monitor relationship staleness, and generate context-aware outreach scripts via Person Copilot.

---

## Why I Built This

A standard LinkedIn connection export is static, flat contact data stored in a CSV file. Existing professional platforms focus on public feed broadcasting and external candidate recruiting; they fail to address personal relationship stewardship—recalling who in your network works at a target company, who can provide an internal referral, who hasn't been contacted in months, or what key details were discussed in a past interaction.

NetworkPath turns static contact lists into an actionable personal network graph by combining relational database metadata, semantic vector retrieval, relationship staleness analytics, network visualization, and AI outreach assistance.

---

## What It Does

- **LinkedIn CSV Ingestion**: Uploads and parses LinkedIn `Connections.csv` files with in-memory validation, handling preambles, missing fields, and date parsing.
- **Relational Connection Storage**: Organizes first-degree connections in PostgreSQL with owner-isolated access (`WHERE "ownerUserId" = $userId`).
- **Semantic RAG Network Search**: Natural language query interface powered by local BGE 768-dimensional vector embeddings and Gemini 3.5 Flash response synthesis.
- **pgvector Similarity Search**: Direct cosine distance execution (`ORDER BY embedding <=> $1::vector`) stored natively alongside relational metadata.
- **Person Copilot**: Connection-scoped AI assistant that loads notes and past imported conversation transcripts to draft personalized outreach scripts.
- **Relationship Health Analytics**: Real-time staleness monitoring categorizing relationships into Active (<90d), Quiet (90–180d), Stale (180–365d), and Dormant (>365d or uncontacted).
- **Interactive Network Graph**: Visual node/edge relationship graph built with React Flow and cached in Redis.
- **Past Transcript Import**: Paste raw conversation transcripts to generate automated interaction summaries, update interaction recency, and re-compute vector embeddings.
- **Intro Request Workflow**: Track internal introduction requests between a requester, bridge connection, and target contact.
- **Dual-Token Authentication**: Secure JWT access tokens in memory and 30-day refresh tokens in HTTP-only `SameSite=Lax` cookies.

---

## Example Queries

| Query | System Behavior |
| :--- | :--- |
| **"Who works at Google?"** | Filters metadata by company name `"Google"` combined with vector semantic search, returning ranked candidate cards with roles and connection dates. |
| **"I need someone for a referral at BNP Paribas."** | Identifies first-degree connections currently or previously at BNP Paribas, ranks candidates by relationship type, and suggests referral angles. |
| **"Who can help me with AI/ML?"** | Executes local BGE vector similarity search over candidate notes, positions, and summary embeddings, matching titles like "Data Scientist" or "AI Researcher". |
| **"Who haven't I talked to in over a year?"** | Queries staleness analytics filtering connections with `lastInteractionAt < 365 days ago` or `null`, presenting dormant contacts for reconnection. |

---

## Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Tier"]
        Browser["User Web Browser"]
    end

    subgraph AppServer ["Next.js App Server (Port 3000)"]
        NextUI["React 19 UI Dashboards"]
        AuthMiddleware["Edge Middleware Auth"]
        AppAPI["Next.js API Routes /api/*"]
    end

    subgraph Services ["Decoupled Microservices"]
        RAGService["Express RAG Service (Port 5001)"]
        AnalyticsService["Express Analytics Service (Port 5002)"]
    end

    subgraph VectorAI ["Vector & Generative Engine"]
        BGEModel["Local BGE ONNX Model (768-dim)"]
        GeminiLLM["Google Gemini 3.5 Flash API"]
    end

    subgraph DataTier ["Data & Caching Tier"]
        PostgreSQL[("PostgreSQL 16 + pgvector")]
        Redis[("Redis 7 Cache & BullMQ")]
    end

    Browser <-->|HTTP / JWT| NextUI
    NextUI <-->|API Calls| AppAPI
    AppAPI -->|Proxy Search & Copilot| RAGService
    AppAPI -->|Proxy Metrics| AnalyticsService
    AppAPI <-->|Prisma ORM| PostgreSQL
    RAGService -->|Local ONNX Inference| BGEModel
    RAGService -->|Generative Synthesis| GeminiLLM
    RAGService <-->|Raw SQL pgvector| PostgreSQL
    AnalyticsService <-->|Cached Queries| Redis
    AppAPI -->|Enqueue Embeddings Job| Redis
    Redis <-->|BullMQ Worker| RAGService
```

---

## RAG Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant NextJS as Next.js API (/api/chat)
    participant RAG as RAG Service (:5001)
    participant BGE as Local BGE ONNX Model
    participant DB as PostgreSQL (pgvector)
    participant Gemini as Gemini 3.5 Flash

    User->>NextJS: Send Query ("Who works at Google?")
    NextJS->>NextJS: Verify Access JWT in Authorization Header
    NextJS->>RAG: Forward HTTP POST /chat with userId & message
    RAG->>BGE: Compute Feature Extraction ("Who works at Google?")
    BGE-->>RAG: Return 768-dim float vector
    RAG->>DB: Execute Raw SQL (ORDER BY embedding <=> query_vector)
    Note over RAG,DB: Enforces WHERE "ownerUserId" = userId
    DB-->>RAG: Return Top 5 Ranked Connection Records + Similarity Scores
    RAG->>Gemini: Construct Prompt (Query + Candidate Cards Context)
    Gemini-->>RAG: Synthesize Natural Language Response with Citations
    RAG-->>NextJS: Return Response Payload
    NextJS-->>User: Render Interactive Answer + Connection Cards
```

---

## Why Local BGE Embeddings?

Instead of relying on third-party cloud embedding APIs, NetworkPath generates vector embeddings locally using `@xenova/transformers` running the `Xenova/bge-base-en-v1.5` ONNX model in Node.js.

- **Vector Dimensions**: 768 floating-point numbers.
- **Inference Speed**: ~19ms per text string.
- **Zero API Cost & Unlimited Quotas**: Runs completely locally inside the application runtime, avoiding daily cloud API quota limits (such as HTTP 429 errors).
- **Privacy First**: Connection text is transformed into vectors locally before storage.
- **Model Separation**:
  - **Retrieval Engine (Local BGE)**: Encoder-only ONNX model for converting text strings into dense 768-dim vector space for similarity search.
  - **Generative Engine (Gemini 3.5 Flash)**: Decoder LLM used strictly for natural-language synthesis, outreach scripting, and transcript summarization.

---

## PostgreSQL + pgvector

NetworkPath stores relational metadata and vector embeddings together in PostgreSQL 16 using the `pgvector` extension, eliminating the need for a separate vector database like Pinecone.

### Cosine Distance Operator (`<=>`)
pgvector calculates vector distance using the cosine distance operator:

$$\text{Cosine Distance} = 1 - \frac{\vec{A} \cdot \vec{B}}{\|\vec{A}\| \|\vec{B}\|}$$

### Representative SQL Query
```sql
SELECT c.id, c."firstName", c."lastName", c.company, c.position, c.notes,
       1 - (ce.embedding <=> $1::vector) as similarity
FROM connections c
JOIN connection_embeddings ce ON c.id = ce."connectionId"
WHERE c."ownerUserId" = $2
ORDER BY ce.embedding <=> $1::vector ASC
LIMIT 5;
```
- `$1::vector`: 768-dimensional query vector array.
- `$2`: Authenticated user ID enforcing **strict tenant isolation**.

---

## Database Schema

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ email_tokens : "has"
    users ||--o{ connections : "owns"
    users ||--o{ connection_embeddings : "owns"
    users ||--o{ conversations : "owns"
    connections ||--o| connection_embeddings : "has"
    connections ||--o{ conversations : "has"
    conversations ||--o{ messages : "contains"

    users {
        string id PK
        string email UK
        string passwordHash
        string role
    }
    connections {
        string id PK
        string ownerUserId FK
        string firstName
        string lastName
        string company
        string position
        datetime connectedOn
        datetime lastInteractionAt
    }
    connection_embeddings {
        string id PK
        string connectionId FK
        string ownerUserId FK
        vector_768 embedding
    }
    conversations {
        string id PK
        string userId FK
        string connectionId FK
        string summary
    }
    messages {
        string id PK
        string conversationId FK
        string sender
        string content
    }
```

---

## Authentication & Security

- **Dual-Token Architecture**: Short-lived access JWT (15-min TTL) held in React client memory; long-lived refresh token (30-day TTL) stored in an HTTP-only, `SameSite=Lax` cookie.
- **XSS & CSRF Protection**: Refresh tokens are inaccessible to JavaScript context, protecting against token theft via XSS.
- **Transparent Refresh Interceptor (`authFetch`)**: Client API wrapper automatically catches HTTP 401 status codes, requests a new access token via `/api/auth/refresh`, and retries the original request seamlessly.
- **Tenant Data Isolation**: Enforced explicitly at the SQL layer across all connection, embedding, copilot, and analytics queries via `WHERE "ownerUserId" = $userId`.

---

## CSV Import Pipeline

```
[Upload CSV] ──► [In-Memory Header Normalization] ──► [Prisma Batch Upsert (PostgreSQL)]
                                                               │
                                                               ▼
                                                     [Enqueue BullMQ Job]
                                                               │
                                                               ▼
                                                    [RAG Worker: BGE 768-dim]
                                                               │
                                                               ▼
                                                    [pgvector SQL Insert]
                                                               │
                                                               ▼
                                                  [Invalidate Redis Cache]
```

- **Parse & Upsert**: Parses LinkedIn exports in memory (<200ms for 1,500 records) using `csv-parse/sync`, updating existing connections via unique composite key `@@unique([ownerUserId, linkedinUrl])`.
- **Background Worker**: Dispatches job payload to BullMQ queue `'connection-embeddings'`. The worker thread generates BGE 768-dim vectors asynchronously without blocking the UI.
- **Cache Invalidation**: Invalidates Redis keys `analytics:<userId>` and `graph:<userId>` upon completion.

---

## Redis & BullMQ

- **Redis 7 Caching**:
  - `analytics:<userId>`: Aggregated network statistics payload (TTL: 300s).
  - `graph:<userId>`: Node and edge layout structure (TTL: 600s).
- **BullMQ Background Processing**:
  - Queue: `'connection-embeddings'`.
  - Worker: Processes vector embedding calculation for newly imported or edited connection records asynchronously.

---

## Analytics Service

Running as an Express microservice on Port 5002, the Analytics Service computes relationship health metrics cached in Redis:
- **Total Connections & Unique Companies**.
- **Top 10 Companies** by connection volume.
- **Relationship Type Breakdown** (`COLLEAGUE`, `CONFERENCE`, `MUTUAL_FRIEND`, `ALUMNI`, `OTHER`).
- **Monthly Network Growth Timeline**.
- **Relationship Staleness Buckets**:
  - **Active**: `lastInteractionAt >= 90 days ago`
  - **Quiet**: `90 days <= lastInteractionAt < 180 days`
  - **Stale**: `180 days <= lastInteractionAt < 365 days`
  - **Dormant**: `lastInteractionAt < 365 days ago` or `null`

---

## Person Copilot

Person Copilot is a targeted AI assistant for individual connections:
1. Selecting a connection loads profile metadata, personal notes, and message thread history (`GET /api/copilot/history`).
2. Generates context-aware outreach recommendations using Gemini 3.5 Flash.
3. **Transcript Import**: Pasting raw interaction transcripts calls Gemini to extract key commitments, updates connection `lastInteractionAt`, and triggers background BGE vector re-embedding.

---

## Microservices Architecture

- **Next.js App Server** (`Port 3000`): Web dashboard, React flow graph, auth endpoints, and API proxy handlers.
- **RAG Service** (`Port 5001`): Express service housing the ONNX BGE model, pgvector query execution, BullMQ worker, and Gemini client.
- **Analytics Service** (`Port 5002`): Express service performing Redis-cached network metrics calculations.

---

## Verified Real Dataset

- **Real Connections**: **1,520 verified records** for user `vedduhijod@gmail.com`.
- **Real Vector Embeddings**: **1,520 768-dimensional BGE embeddings** (0 missing embeddings, 0 fallback hash vectors).
- **Synthetic Data Distinction**: Benchmark load-testing scripts previously evaluated a synthetic 11,299-record dataset to verify BullMQ queue scalability. Real personal network data remains strictly 1,520 records.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend Framework** | Next.js 16 (App Router), React 19, Tailwind CSS |
| **State & Graph** | TanStack React Query, React Flow |
| **Backend & Microservices**| Node.js, Express.js (Ports 5001, 5002) |
| **Database & ORM** | PostgreSQL 16 + pgvector 0.8.2, Prisma ORM 6 |
| **Vector Embedding Model** | `@xenova/transformers` (`Xenova/bge-base-en-v1.5`, 768 dimensions) |
| **Generative LLM** | Google Gemini 3.5 Flash (`gemini-3.5-flash`) |
| **Cache & Queue** | Redis 7 Alpine, BullMQ |
| **Authentication** | Dual-token JWT (Access JWT + HTTP-Only Refresh Cookie), Bcrypt |
| **Containerization** | Docker, Docker Compose |

---

## Project Structure

```text
networkpath/
├── docker-compose.yml           # Multi-container orchestration (db, redis, app, rag, analytics)
├── Dockerfile                   # Next.js application container build
├── prisma/
│   └── schema.prisma            # Prisma schema models & pgvector definition
├── services/
│   ├── rag-service/             # RAG microservice (Port 5001), BGE ONNX model & worker
│   └── analytics-service/       # Analytics microservice (Port 5002) & Redis cache
├── src/
│   ├── app/                     # Next.js App Router pages & API proxy routes
│   │   ├── (auth)/              # Login, Signup, Password Reset pages
│   │   ├── (dashboard)/         # Dashboard, Connections, Chat, Analytics, Graph pages
│   │   └── api/                 # Auth, Connections, Chat, Copilot, Analytics API handlers
│   ├── components/              # Dashboard widgets, React Flow graph custom nodes
│   └── lib/                     # Auth tokens, Redis client, BullMQ queue, CSV parser
├── scripts/                     # Operational developer maintenance scripts
├── ARCHITECTURE.md              # Architectural specification document
└── NETWORKPATH_COMPLETE_A_TO_Z_INTERVIEW_GUIDE.md # Master interview handbook
```

---

## Key API Routes

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Authenticates user; returns Access JWT + HTTP-only Refresh cookie. |
| `POST` | `/api/auth/refresh` | Issues a new Access JWT using HTTP-only Refresh cookie. |
| `POST` | `/api/connections/import` | Uploads and parses LinkedIn CSV; enqueues vector embedding job. |
| `GET` | `/api/connections` | Fetches paginated connection list with search & company filters. |
| `POST` | `/api/chat` | Proxies natural-language RAG query to RAG Service. |
| `POST` | `/api/copilot/chat` | Sends message to Person Copilot drawer with transcript memory. |
| `POST` | `/api/copilot/import-chat` | Imports pasted transcript, updates recency, and re-embeds vector. |
| `GET` | `/api/analytics` | Proxies network analytics query to Analytics Service. |
| `GET` | `/api/health` | System health status check. |

---

## Local Development Setup

### 1. Prerequisites
- Docker & Docker Compose
- Node.js 20+

### 2. Environment Configuration
Create a `.env` file in the root directory:
```env
DATABASE_URL="postgresql://networkpath:networkpath@127.0.0.1:5433/networkpath"
REDIS_HOST="127.0.0.1"
REDIS_PORT="6379"
RAG_SERVICE_URL="http://127.0.0.1:5001"
ANALYTICS_SERVICE_URL="http://127.0.0.1:5002"
JWT_ACCESS_SECRET="dev-access-secret-abc123xyz"
JWT_REFRESH_SECRET="dev-refresh-secret-def456uvw"
GEMINI_API_KEY="your-gemini-api-key"
```

### 3. Start Infrastructure & Services
```bash
# 1. Start PostgreSQL & Redis containers
docker-compose up -d db redis

# 2. Install root dependencies
npm install

# 3. Apply Prisma database migrations
npx prisma db push

# 4. Start Next.js development server
npm run dev

# 5. Start RAG microservice (in a separate terminal)
cd services/rag-service && npm install && npm run dev

# 6. Start Analytics microservice (in a separate terminal)
cd services/analytics-service && npm install && npm run dev
```

---

## Environment Variables

| Variable Name | Description | Consuming Service |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string | Next.js App, RAG Service, Analytics Service |
| `REDIS_HOST` / `REDIS_PORT` | Redis server connection parameters | Next.js App, RAG Service, Analytics Service |
| `RAG_SERVICE_URL` | Express RAG service URL (`http://127.0.0.1:5001`) | Next.js App Proxy |
| `ANALYTICS_SERVICE_URL` | Express Analytics service URL (`http://127.0.0.1:5002`) | Next.js App Proxy |
| `JWT_ACCESS_SECRET` | Secret key for access JWT signing | Next.js Auth API & Middleware |
| `JWT_REFRESH_SECRET` | Secret key for refresh JWT signing | Next.js Auth API |
| `GEMINI_API_KEY` | API key for Gemini 3.5 Flash | RAG Service |

---

## Design Decisions

| Technical Decision | Selected Choice | Rationale |
| :--- | :--- | :--- |
| **Vector Storage** | PostgreSQL + `pgvector` | Keeps relational metadata and vector embeddings in a single database, simplifying transactions and tenant isolation without managing a separate vector DB. |
| **Vector Embeddings** | Local BGE (`bge-base-en-v1.5`) | Runs local ONNX inference in Node.js, eliminating third-party embedding API costs and quota rate-limit crashes. |
| **Generative Model** | Google Gemini 3.5 Flash | Provides fast, high-quality natural language synthesis for search results, Copilot scripting, and transcript summaries. |
| **Background Processing**| BullMQ + Redis | Decouples vector generation from CSV import HTTP requests, keeping upload response times under 200ms. |
| **Caching Layer** | Redis 7 | Caches heavy network graph layouts and analytics aggregations, reducing query response times to <15ms. |

---

## Tradeoffs & Limitations

- **Resource Consumption**: Running ONNX BGE feature extraction locally in Node.js requires ~300MB RAM per worker thread during batch embedding runs.
- **Microservices Orchestration**: Running separate Express microservices requires managing multi-port local orchestration or container setup.
- **pgvector Scale**: Sequential pgvector cosine distance scans without an index scale efficiently up to ~50k vectors; larger datasets require an HNSW index (`vector_cosine_ops`).

---

## Future Improvements

- **HNSW Vector Indexing**: Add an explicit HNSW index (`CREATE INDEX ON connection_embeddings USING hnsw (embedding vector_cosine_ops)`) to support sub-10ms vector search across 100k+ records.
- **Reranking Engine**: Integrate a cross-encoder reranker to refine top pgvector candidates before passing context to Gemini.
- **Automated E2E Test Suite**: Expand integration test coverage for authentication token refresh flows and RAG query response formatting.

---

## Interview Highlights

- **Local RAG Architecture**: Zero-cost, privacy-first local BGE embedding model integrated with PostgreSQL pgvector cosine similarity search.
- **Strict Tenant Isolation**: Parameterized SQL queries enforcing `WHERE "ownerUserId" = $userId` across relational and vector searches.
- **Dual-Token JWT Security**: Short-lived memory access tokens paired with HTTP-only refresh cookies and automatic client retry interceptors.
- **Asynchronous Ingestion**: Synchronous CSV database upsert coupled with BullMQ background worker queues for asynchronous vector computation.

---

## Resume Description

### Project Summary
Built NetworkPath, an AI-powered Personal Atlas platform using Next.js 16, PostgreSQL pgvector, local BGE vector embeddings, and Gemini 3.5 Flash for natural-language network search and copilot outreach.

### Resume Bullet Points
- Architected a local RAG retrieval pipeline combining PostgreSQL pgvector cosine distance (`<=>`) and local BGE ONNX embeddings (768-dim) to enable sub-50ms natural-language query execution over 1,500+ personal network records.
- Implemented Person Copilot using Gemini 3.5 Flash and structured conversation memory, generating context-aware referral outreach scripts and automated interaction summaries.
- Designed a high-throughput ingestion engine with Next.js App Router and BullMQ to process batch CSV connection uploads asynchronously via background worker threads.

### Technology Line
`Next.js 16, React 19, TypeScript, PostgreSQL, pgvector, Redis, BullMQ, Express.js, ONNX/BGE, Gemini 3.5 Flash, Docker`

---

## Interview Pitch (60-90 Seconds)

> *"NetworkPath is a full-stack Personal Atlas and network intelligence application built with Next.js 16, PostgreSQL pgvector, Redis, BullMQ, and local BGE vector embeddings.
>
> It transforms static LinkedIn CSV connection exports into an interactive, semantically searchable network graph. Users can query their network in natural language ('Who works at Google?'), identify referral pathways ('Who can help me at BNP?'), track relationship staleness across 90-day and 365-day intervals, and launch Person Copilot for context-aware outreach scripting.
>
> To maximize privacy and eliminate API rate limits, I implemented local 768-dimensional ONNX vector embeddings using `bge-base-en-v1.5`, executing hybrid SQL cosine similarity search directly inside PostgreSQL. Generative responses and transcript summaries are handled by Gemini 3.5 Flash, backed by dual-token JWT authentication and multi-tiered Redis caching."*
