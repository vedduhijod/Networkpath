import { prisma } from "../src/lib/prisma";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const EMAIL = process.env.TEST_EMAIL || "vedduhijod@gmail.com";
const PASSWORD = process.env.TEST_PASSWORD || "password123";

interface LatencyResult {
  endpoint: string;
  method: string;
  statusCode: number;
  durationMs: number;
  details?: string;
}

async function runMeasurements() {
  console.log("\n" + "=".repeat(70));
  console.log("⚡ NETWORKPATH REAL PERFORMANCE MEASUREMENT SUITE");
  console.log("=".repeat(70));
  console.log(`Target Host: ${BASE_URL}`);
  console.log(`Test Account: ${EMAIL}\n`);

  const results: LatencyResult[] = [];

  // 1. Measure Login Endpoint
  const loginStart = performance.now();
  let accessToken: string | null = null;
  let cookieHeader: string | null = null;

  try {
    const res = await fetch(`${BASE_URL}/api/auth/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
      redirect: "follow",
    });

    const loginEnd = performance.now();
    const durationMs = parseFloat((loginEnd - loginStart).toFixed(2));

    if (res.ok) {
      const data = await res.json();
      accessToken = data.accessToken;
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) {
        cookieHeader = setCookie.split(";")[0];
      }
      results.push({
        endpoint: "/api/auth/login",
        method: "POST",
        statusCode: res.status,
        durationMs,
        details: `User ID: ${data.user?.id}`,
      });
    } else {
      results.push({
        endpoint: "/api/auth/login",
        method: "POST",
        statusCode: res.status,
        durationMs,
        details: "Login failed — make sure user exists & email is verified",
      });
    }
  } catch (err) {
    console.error("Error during login test:", err);
    return;
  }

  if (!accessToken) {
    console.error("❌ Aborting remaining API tests because login failed.");
    console.log("Tip: Run signup/verify or make sure dev server is running at " + BASE_URL);
    return;
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };
  if (cookieHeader) {
    headers.Cookie = cookieHeader;
  }

  // 2. Measure GET /api/connections/graph
  try {
    const start = performance.now();
    const res = await fetch(`${BASE_URL}/api/connections/graph/`, { headers, redirect: "follow" });
    const end = performance.now();
    const durationMs = parseFloat((end - start).toFixed(2));

    if (res.ok) {
      const data = await res.json();
      results.push({
        endpoint: "/api/connections/graph",
        method: "GET",
        statusCode: res.status,
        durationMs,
        details: `Nodes: ${data.nodes?.length}, Edges: ${data.edges?.length}`,
      });
    } else {
      results.push({
        endpoint: "/api/connections/graph",
        method: "GET",
        statusCode: res.status,
        durationMs,
        details: "Error fetching graph",
      });
    }
  } catch (err) {
    console.error("Error testing /api/connections/graph:", err);
  }

  // 3. Measure GET /api/connections (list)
  try {
    const start = performance.now();
    const res = await fetch(`${BASE_URL}/api/connections/?limit=100`, { headers, redirect: "follow" });
    const end = performance.now();
    const durationMs = parseFloat((end - start).toFixed(2));

    if (res.ok) {
      const data = await res.json();
      results.push({
        endpoint: "/api/connections?limit=100",
        method: "GET",
        statusCode: res.status,
        durationMs,
        details: `Retrieved: ${data.connections?.length}, Total DB: ${data.pagination?.total}`,
      });
    } else {
      results.push({
        endpoint: "/api/connections",
        method: "GET",
        statusCode: res.status,
        durationMs,
        details: "Error fetching connections",
      });
    }
  } catch (err) {
    console.error("Error testing /api/connections:", err);
  }

  // 4. Measure GET /api/connections/stale
  try {
    const start = performance.now();
    const res = await fetch(`${BASE_URL}/api/connections/stale/?months=6`, { headers, redirect: "follow" });
    const end = performance.now();
    const durationMs = parseFloat((end - start).toFixed(2));

    if (res.ok) {
      const data = await res.json();
      results.push({
        endpoint: "/api/connections/stale",
        method: "GET",
        statusCode: res.status,
        durationMs,
        details: `Stale Count: ${data.count}`,
      });
    }
  } catch (err) {
    console.error("Error testing /api/connections/stale:", err);
  }

  // 5. Database direct record counts via Prisma ORM
  console.log("\n📊 API LATENCY BENCHMARK RESULTS:");
  console.table(results);

  console.log("\n🗄️ DIRECT POSTGRESQL DATABASE RECORD COUNTS:");
  const userCount = await prisma.user.count();
  const connectionCount = await prisma.connection.count();
  const introRequestCount = await prisma.introRequest.count();

  console.table([
    { Metric: "Total Database Users", Count: userCount },
    { Metric: "Total Database Connections", Count: connectionCount },
    { Metric: "Total Intro Requests", Count: introRequestCount },
  ]);

  console.log("\n" + "=".repeat(70));
  console.log("✅ MEASUREMENT COMPLETED SUCCESSFULLY");
  console.log("=".repeat(70) + "\n");
}

runMeasurements()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
