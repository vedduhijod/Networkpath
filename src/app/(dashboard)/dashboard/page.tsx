"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth/client";
import { useEffect, useState } from "react";
import { RelationshipHealthWidget } from "@/components/dashboard/RelationshipHealthWidget";
import { ReuploadReminderBanner } from "@/components/dashboard/ReuploadReminderBanner";
import { useRouter } from "next/navigation";

interface Stats {
  totalConnections: number;
  companies: number;
  recentConnections: number;
}

interface CompanyGroup {
  company: string;
  count: number;
  connections: Array<{
    id: string;
    firstName: string;
    lastName: string;
    position: string | null;
  }>;
}

export default function DashboardPage() {
  const { user, authFetch } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Company search state
  const [companyQuery, setCompanyQuery] = useState("");
  const [companySearchResults, setCompanySearchResults] = useState<CompanyGroup[]>([]);
  const [isSearchingCompany, setIsSearchingCompany] = useState(false);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await authFetch("/api/connections?limit=1");
        if (res.ok) {
          const data = await res.json();
          const total = data.pagination?.total || 0;

          const allRes = await authFetch("/api/connections?limit=1000");
          let companies = 0;
          let recent = 0;
          if (allRes.ok) {
            const allData = await allRes.json();
            const uniqueCompanies = new Set(
              allData.connections
                ?.map((c: { company: string | null }) => c.company)
                .filter(Boolean)
            );
            companies = uniqueCompanies.size;

            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            recent = allData.connections?.filter(
              (c: { connectedOn: string | null }) =>
                c.connectedOn && new Date(c.connectedOn) >= thirtyDaysAgo
            ).length || 0;
          }

          setStats({ totalConnections: total, companies, recentConnections: recent });
        }
      } catch {
        // Non-critical
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [authFetch]);

  // Company search handler
  useEffect(() => {
    if (!companyQuery.trim()) {
      setCompanySearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingCompany(true);
      try {
        const res = await authFetch(
          `/api/connections/search-by-company?q=${encodeURIComponent(companyQuery.trim())}`
        );
        if (res.ok) {
          const data = await res.json();
          setCompanySearchResults(data.groups || []);
        }
      } catch {
        // Handle silently
      } finally {
        setIsSearchingCompany(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [companyQuery, authFetch]);

  const statCards = [
    {
      label: "TOTAL CONNECTIONS FILED",
      value: stats?.totalConnections ?? 0,
      code: "1ST DEGREE",
    },
    {
      label: "ACTIVE ORGANIZATIONS",
      value: stats?.companies ?? 0,
      code: "COMPANIES",
    },
    {
      label: "RECENT ADDITIONS (30D)",
      value: stats?.recentConnections ?? 0,
      code: "FIELD LOG",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-rule pb-4">
        <span className="font-mono text-xs text-ink-muted uppercase tracking-widest">
          Surveyor&apos;s Field Log
        </span>
        <h1 className="font-serif text-3xl font-bold text-ink mt-0.5">
          Network Overview{user?.email ? ` — ${user.email.split("@")[0]}` : ""}
        </h1>
        <p className="text-ink-muted text-sm mt-1">
          Catalog metrics, organization lookups, and relationship health records.
        </p>
      </div>

      {/* Weekly Re-upload Reminder Banner */}
      <ReuploadReminderBanner totalConnections={stats?.totalConnections} />

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statCards.map((stat) => (
          <div key={stat.label} className="catalog-card p-5">
            <div className="flex justify-between items-start mb-2">
              <span className="font-mono text-[10px] text-ink-muted uppercase tracking-wider">
                {stat.label}
              </span>
              <span className="badge-rule text-[9px]">{stat.code}</span>
            </div>
            {isLoading ? (
              <div className="w-16 h-8 bg-paper rounded animate-pulse" />
            ) : (
              <p className="font-mono text-2xl font-bold text-ink">
                {stat.value.toLocaleString()}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Organization Connection Lookup */}
      <div className="catalog-card p-6">
        <div className="border-b border-rule pb-3 mb-4">
          <span className="font-mono text-[10px] text-verdigris uppercase tracking-widest font-semibold">
            Catalog Lookup
          </span>
          <h2 className="font-serif text-lg font-bold text-ink">
            Organization Intro Finder — Who do I know at...?
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Search any company or organization to locate your 1st-degree filed connections.
          </p>
        </div>

        <div className="relative">
          <input
            type="text"
            value={companyQuery}
            onChange={(e) => setCompanyQuery(e.target.value)}
            placeholder="Enter organization name (e.g., Stripe, Google, Acme Inc)..."
            className="input-field py-2.5 font-mono text-xs"
            id="company-finder-input"
            aria-label="Search connections by organization"
          />
          {isSearchingCompany && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-verdigris">
              Searching...
            </div>
          )}
        </div>

        {/* Results List */}
        {companySearchResults.length > 0 && (
          <div className="mt-4 space-y-3 max-h-60 overflow-y-auto pt-2 border-t border-rule">
            {companySearchResults.map((group) => (
              <div key={group.company} className="p-3 rounded-md bg-paper border border-rule">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-xs font-semibold text-ink uppercase">
                    {group.company} ({group.count} {group.count === 1 ? "record" : "records"})
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {group.connections.map((c) => (
                    <div key={c.id} className="flex items-center justify-between p-2 rounded bg-paper-surface border border-rule">
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-serif font-medium text-ink truncate">
                          {c.firstName} {c.lastName}
                        </p>
                        <p className="text-[10px] font-sans text-ink-muted truncate">
                          {c.position || "Member"}
                        </p>
                      </div>
                      <button
                        onClick={() => router.push(`/intro-requests?bridgeId=${c.id}`)}
                        className="btn-primary text-xs py-1 px-2.5 shrink-0"
                      >
                        Request introduction
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {companyQuery.trim() && !isSearchingCompany && companySearchResults.length === 0 && (
          <p className="text-xs font-mono text-ink-muted mt-3">
            No 1st-degree records found for &quot;{companyQuery}&quot;.
          </p>
        )}
      </div>

      {/* Relationship Health Widget */}
      <RelationshipHealthWidget />

      {/* Navigation Quick Shortcuts */}
      <div>
        <h2 className="font-serif text-lg font-bold text-ink mb-3">
          Atlas Tools
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href="/graph"
            className="catalog-card-hover p-5 block group"
            id="quick-graph"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-bold text-ink text-sm">Distance Chart</span>
              <span className="font-mono text-xs text-verdigris">MAP →</span>
            </div>
            <p className="text-ink-muted text-xs font-sans">
              View your interactive 1st-degree connection distance chart centered on You.
            </p>
          </Link>

          <Link
            href="/intro-requests"
            className="catalog-card-hover p-5 block group"
            id="quick-intros"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-bold text-ink text-sm">Intro Requests</span>
              <span className="font-mono text-xs text-verdigris">LOG →</span>
            </div>
            <p className="text-ink-muted text-xs font-sans">
              Draft connection introduction messages and monitor active request statuses.
            </p>
          </Link>

          <Link
            href="/upload"
            className="catalog-card-hover p-5 block group"
            id="quick-upload"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif font-bold text-ink text-sm">Import Records</span>
              <span className="font-mono text-xs text-verdigris">CSV →</span>
            </div>
            <p className="text-ink-muted text-xs font-sans">
              Import or update your personal LinkedIn Connections.csv dataset.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
