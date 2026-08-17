# NetworkPath Architecture: Service-Oriented Split with Shared Database

## Executive Summary & Architectural Classification

NetworkPath is structured as a **service-oriented architecture (SOA) with a shared database**. It splits workload-heavy background capabilities into dedicated, containerized micro-processes while sharing a central PostgreSQL database and Redis instance.

> [!IMPORTANT]
> **Architectural Honest Distinction**: This system is **NOT textbook microservices**. True microservices enforce strict database-per-service isolation, where each service owns its private data store and cross-service data access occurs strictly via APIs or asynchronous message buses. NetworkPath deliberately uses a **service-oriented split with a shared database**. This choice avoids the operational complexity of distributed sagas and cross-service data replication at the current project scale.

---

## 1. System Components & Service Topology

```
+-----------------------------------------------------------------------------------+
| NetworkPath System (Docker Bridge Network: networkpath-net)                        |
|                                                                                   |
|  +-----------------------+     HTTP (Port 5001)     +--------------------------+  |
|  | Service 1: Core App   |------------------------->| Service 2: RAG Chat      |  |
|  | Next.js App (Port 3000)|                          | Node/Express (Port 5001) |  |
|  | - Auth, Connections   |     HTTP (Port 5002)     | - Vector Search (pgvector)|  |
|  | - Graph, CSV Upload   |------------------------->| - BullMQ Worker          |  |
|  +-----------------------+                          | - Gemini LLM Integration |  |
|              |                                      +--------------------------+  |
|              |                                                   |                |
|              |         +--------------------------+              |                |
|              +-------->| Service 3: Analytics     |<-------------+                |
|                        | Node/Express (Port 5002) |                               |
|                        | - SQL Aggregations       |                               |
|                        | - Redis Cache Layer      |                               |
|                        +--------------------------+                               |
|                                     |                                             |
|                                     v                                             |
|             +-------------------------------------------------+                   |
|             | Shared Data Storage Layer                       |                   |
|             | - PostgreSQL 16 (with pgvector extension)       |                   |
|             | - Redis 7 (BullMQ Queue & Analytics Cache)      |                   |
|             +-------------------------------------------------+                   |
+-----------------------------------------------------------------------------------+
```

---

## 2. Resource-Profile Justification for Process Separation

Splitting NetworkPath into three separate processes is driven by distinct workload patterns, resource utilization profiles, and scaling requirements:

| Service | Primary Responsibility | Workload & Resource Profile | Latency Expectation | Scaling Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Service 1: Core App** | Auth, Connections CRUD, Graph UI, Intro Requests | I/O-bound, fast synchronous DB queries, light UI rendering | **Fast & Predictable** (< 50ms) | Scale horizontally behind load balancer based on HTTP request volume. |
| **Service 2: RAG Chat Service** | Vector embedding generation, semantic similarity search (`pgvector`), grounded Gemini prompt assembly | CPU & External API-bound, high memory allocation, variable network latency to external LLMs | **High & Unpredictable** (1.5s - 6s) | Process isolation ensures slow Gemini API calls and vector calculations never block core web requests. |
| **Service 3: Analytics Service** | Multi-table SQL aggregations (`GROUP BY`, timeline bucket calculation) | Compute/Memory-heavy on database engine, heavy sequential scans over connection sets | **Medium** (100ms - 400ms un-cached) | Isolated compute process. Implements Redis caching (5-min TTL) to keep dashboard load times < 5ms. |

---

## 3. The Shared-Database Tradeoff: A Deliberate Engineering Decision

### Why Share the Database?
In textbook microservices, Service 2 (RAG Chat) and Service 3 (Analytics) would maintain their own isolated databases. However, at NetworkPath's current operational scale, sharing a single PostgreSQL 16 instance with the `pgvector` extension was selected for specific architectural reasons:

1. **Avoided Cross-Service Synchronization Overhead**: The RAG service requires complete access to connection notes, job titles, and companies. If RAG lived in a separate database, every connection creation or CSV upload would require double-writing or asynchronous CDC (Change Data Capture) pipelines to keep RAG's database in sync.
2. **Simplified Operational Complexity**: Maintaining 3 separate database instances, connection pools, and migration pipelines adds high operational drag without benefit for a single engineering team.
3. **Transaction Simplicity**: Core CRUD operations and connection updates can commit atomically within a single database transaction.

### The Tradeoff (What We Sacrificed)
- **Coupling at the Schema Layer**: Changes to the `connections` table schema require coordinated updates across all three services.
- **Database Resource Contention**: A spike in analytics aggregation queries or `pgvector` indexing calculations can temporarily compete for CPU/IOPS with core app transactional queries.

### Future Evolution Path (When Database-per-Service Would Be Justified)
If NetworkPath scales to millions of users or independent team boundaries emerge:
- **Phase 1 (Current)**: Service-oriented split + Shared PostgreSQL & Redis (Current state).
- **Phase 2 (Growth)**: Dedicated PostgreSQL Read-Replicas for Analytics and RAG queries.
- **Phase 3 (Enterprise Scale)**: True database-per-service isolation with Debezium/Kafka CDC streaming connection events into a dedicated Vector Database (e.g. Qdrant / Pinecone) for RAG.

---

## 4. Feature Implementation Details

### Service 2 — RAG Chat Service

#### Feature A: "Ask Your Network" (`POST /chat`)
1. **Asynchronous Vector Indexing**: When a user imports a CSV or creates/updates a connection, the core app enqueues a job into a BullMQ queue (`connection-embeddings`) backed by Redis. A background worker in the RAG service processes the job asynchronously, generating a 768-dimensional text embedding via Gemini `text-embedding-004` (or deterministic vector fallback) and storing it in `connection_embeddings`.
2. **Hard Security Boundary**: Vector similarity search strictly enforces user boundary filtering:
   ```sql
   SELECT c.id, c."firstName", c."lastName", c.company, c.position, c.notes,
          (ce.embedding <=> $1::vector) AS distance
   FROM connection_embeddings ce
   JOIN connections c ON ce."connectionId" = c.id
   WHERE ce."ownerUserId" = $2
   ORDER BY ce.embedding <=> $1::vector ASC
   LIMIT 5;
   ```
   **Security Guarantee**: Cross-user vector data leakage is impossible because `WHERE ownerUserId = ?` is enforced directly at the SQL engine level.
3. **Grounded Answer Generation**: The top retrieved connections are formatted into a prompt context sent to Gemini, which returns a grounded answer explicitly citing the source connections.

#### Feature B: "Suggest a Reply" (`POST /suggest-reply`)
- **Terms-Compliant Architecture**: LinkedIn's API terms restrict automated reading or scraping of live inbox messages. NetworkPath avoids automated LinkedIn inbox connections.
- **User Paste Flow**: The UI provides a manual paste box for users to paste conversation snippets. The service combines this snippet with saved connection notes to generate a warm, professional reply suggestion. UI copy plainly disclaims: *"Paste their message below — we don't have access to your LinkedIn conversations."*

### Service 3 — Analytics Service (`GET /analytics/:userId`)
- Runs aggregate queries against the shared PostgreSQL database computing:
  - Top companies by connection count.
  - Relationship type breakdown (Colleague, Conference, Alumni, Mutual Friend, Other).
  - Network growth timeline (monthly grouping using `connectedOn`).
  - Stale connection breakdown (Active $\le 90$d, Quiet 90–180d, Stale 180–365d, Dormant $>365$d).
- **Caching Strategy**: Aggregated JSON results are cached in Redis under `analytics:cache:${userId}` with a 300-second (5-minute) TTL. Subsequent dashboard visits complete in `< 5ms`.

---

## 5. Service Communication & Graceful Degradation

### Network Communication
- Services communicate over HTTP within the internal Docker bridge network (`http://rag-service:5001`, `http://analytics-service:5002`).
- Next.js API routes act as an edge gateway proxying requests from the browser to the backend services.

### Health Monitoring & Degradation Behavior
All services expose a `GET /health` endpoint. Next.js API proxy routes enforce short timeouts (AbortController):

| Down Component | Impact on Core Web App | User Experience / Degradation Behavior |
| :--- | :--- | :--- |
| **RAG Chat Service Down** | None (Core app remains 100% operational) | Chat UI displays a clean notice: *"RAG Chat service is currently offline. Your connection data is safe."* No page crashes or hangs. |
| **Analytics Service Down** | None (Core app remains 100% operational) | Analytics page displays a degraded status card: *"Analytics engine is currently offline."* Navigation and core features function normally. |
| **Redis Down** | Async vector queue & analytics cache fallback | Analytics runs un-cached queries directly against PostgreSQL; BullMQ retries jobs gracefully. |

---

## 6. Technical Interview Defense Guide

### Anticipated Interview Question 1: *"Isn't this system still tightly coupled because all services share one PostgreSQL database?"*

> **Sample Answer to Read Aloud**:
> *"Yes, at the storage layer, they share a database, which means schema modifications require coordination across services. However, calling this 'coupled' misses the primary engineering goal of this split: **process-level resource and latency isolation**.
>
> RAG involves external LLM calls with 3-second unpredictable latencies, while Analytics involves heavy aggregation queries. If both ran inside the monolithic Next.js process, a surge in chat questions or dashboard views could exhaust the Node event loop and block core user logins or connection updates.
>
> By isolating RAG and Analytics into separate Docker processes, we guarantee that core CRUD stays fast (<50ms) regardless of AI or analytics load. We deliberately chose a shared PostgreSQL instance over database-per-service to avoid the massive operational overhead of event-driven data sync (like Debezium or CDC) at our current scale. It's a deliberate pragmatic tradeoff between process isolation and operational simplicity."*

### Anticipated Interview Question 2: *"How do you prevent vector search from returning another user's private connections?"*

> **Sample Answer to Read Aloud**:
> *"Multitenancy security is enforced strictly at the database layer, not in application code. Every vector similarity query includes `WHERE ce.ownerUserId = $userId` in the raw SQL statement before vector distance calculation and ranking. Even if an attacker manipulates the embedding prompt, PostgreSQL filters candidates at the engine level before returning any vector matches."*

### Anticipated Interview Question 3: *"Why generate vector embeddings asynchronously via BullMQ instead of synchronously during connection creation?"*

> **Sample Answer to Read Aloud**:
> *"Generating an embedding involves a remote HTTP call to Gemini's embedding API. When a user uploads a LinkedIn CSV containing 1,000 connections, making 1,000 synchronous API calls would cause the CSV import request to time out or take minutes. Pushing job IDs to a Redis-backed BullMQ queue returns immediate success to the user (<500ms for 1,000 rows) while background worker threads generate embeddings asynchronously without blocking the user interface."*

---

## 7. Account Isolation & Synthetic Benchmark Guidelines

To ensure user accounts (such as `vedduhijod@gmail.com`) maintain 100% data authenticity for real personal LinkedIn CSV imports, NetworkPath enforces strict separation between real user accounts and synthetic benchmark test accounts:

- **Personal User Account (`vedduhijod@gmail.com`)**: Reserved strictly for genuine user CSV uploads and personal network analysis. Synthetic benchmark scripts (`run_benchmarks_all.ts`, `generate_test_csv.ts`, `benchmark_direct.ts`) are explicitly forbidden from inserting records into this user account.
- **Dedicated Benchmark Account (`test-benchmark@networkpath.io`)**: User ID `cmsvtqq070000ljmrq6z0ai83`. All large-scale performance testing (1,300, 10,000+ connection benchmarks, stress tests) targets this dedicated test account exclusively.
