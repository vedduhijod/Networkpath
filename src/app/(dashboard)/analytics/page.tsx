"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/client";

interface TopCompany {
  company: string;
  count: number;
}

interface RelationshipItem {
  relationshipType: string;
  count: number;
  percentage: number;
}

interface GrowthPoint {
  month: string;
  added: number;
  cumulative: number;
}

interface AnalyticsData {
  totalConnections: number;
  totalCompanies: number;
  topCompanies: TopCompany[];
  relationshipBreakdown: RelationshipItem[];
  networkGrowth: GrowthPoint[];
  staleTrends: {
    active: number;
    quiet: number;
    stale: number;
    dormant: number;
  };
  oldestConnectionDate?: string | null;
  newestConnectionDate?: string | null;
  cached?: boolean;
  queryTimeMs?: string;
  unavailable?: boolean;
  message?: string;
}

export default function AnalyticsPage() {
  const { authFetch } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      // Use authFetch wrapper from useAuth hook (automatically attaches Bearer token & retries with refresh token on 401)
      const url = `/api/analytics${forceRefresh ? "?forceRefresh=true" : ""}`;
      const res = await authFetch(url);

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error ${res.status}`);
      }

      const json = await res.json();
      setData(json);
    } catch (err: any) {
      console.error("Failed to fetch analytics:", err);
      setError(err.message || "Failed to communicate with Analytics Service.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [authFetch]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (isLoading) {
    return (
      <div className="py-16 text-center space-y-3 font-mono">
        <svg className="animate-spin h-6 w-6 text-verdigris mx-auto" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
        <p className="text-ink-muted text-xs uppercase tracking-widest">
          Computing network aggregation queries...
        </p>
      </div>
    );
  }

  const maxCompanyCount = data?.topCompanies?.[0]?.count || 1;
  const maxGrowthCumulative = data?.networkGrowth?.[data.networkGrowth.length - 1]?.cumulative || 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-ink-muted uppercase tracking-wider mb-1">
            <span>Analytics Engine</span>
            <span>/</span>
            <span className="text-verdigris font-semibold">Service 3: Analytics</span>
          </div>
          <h1 className="text-2xl font-serif font-bold text-ink">Network Intelligence & Trends</h1>
          <p className="text-sm text-ink-muted mt-1">
            Aggregated statistics over your imported connection catalog.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {data?.cached && (
            <span className="text-[11px] font-mono text-verdigris bg-verdigris/10 border border-verdigris/30 px-2 py-1 rounded">
              ⚡ Cached (Redis)
            </span>
          )}
          {data?.queryTimeMs && (
            <span className="text-[11px] font-mono text-ink-muted bg-paper-surface border border-rule px-2 py-1 rounded">
              {data.queryTimeMs}ms
            </span>
          )}
          <button
            onClick={() => fetchAnalytics(true)}
            disabled={isRefreshing}
            className="px-3.5 py-1.5 bg-paper-surface border border-rule hover:bg-paper-hover text-ink font-mono text-xs rounded-md transition-colors disabled:opacity-50 flex items-center gap-1.5"
          >
            <svg className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{isRefreshing ? "Refreshing..." : "Refresh Stats"}</span>
          </button>
        </div>
      </div>

      {/* Unavailable / Degraded Notice */}
      {data?.unavailable && (
        <div className="p-4 rounded-lg bg-rust/10 border border-rust/30 text-ink flex items-start gap-3">
          <div className="p-2 rounded bg-rust/20 text-rust shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold text-sm">Analytics Service Degraded</h3>
            <p className="text-xs text-ink-muted mt-0.5">
              {data.message || "The analytics background service is offline. Core app features remain operational."}
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-paper-surface border border-rule p-4 rounded-lg shadow-xs">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted mb-1">Total Connections</div>
          <div className="text-3xl font-serif font-bold text-ink">{data?.totalConnections || 0}</div>
          <div className="text-[11px] text-ink-muted mt-1">Imported records in catalog</div>
        </div>

        <div className="bg-paper-surface border border-rule p-4 rounded-lg shadow-xs">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted mb-1">Unique Companies</div>
          <div className="text-3xl font-serif font-bold text-ink">{data?.totalCompanies || 0}</div>
          <div className="text-[11px] text-ink-muted mt-1">Distinct organizations</div>
        </div>

        <div className="bg-paper-surface border border-rule p-4 rounded-lg shadow-xs">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted mb-1">Active Relationships</div>
          <div className="text-3xl font-serif font-bold text-verdigris">{data?.staleTrends?.active || 0}</div>
          <div className="text-[11px] text-ink-muted mt-1">Interacted within 90 days</div>
        </div>

        <div className="bg-paper-surface border border-rule p-4 rounded-lg shadow-xs">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-muted mb-1">Dormant Contacts</div>
          <div className="text-3xl font-serif font-bold text-rust">{data?.staleTrends?.dormant || 0}</div>
          <div className="text-[11px] text-ink-muted mt-1">No contact in &gt;365 days</div>
        </div>
      </div>

      {/* Top Companies & Relationship Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Companies Chart */}
        <div className="bg-paper-surface border border-rule p-5 rounded-lg space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-serif font-bold text-ink">Top Companies</h2>
            <span className="text-xs font-mono text-ink-muted">By Connection Count</span>
          </div>

          {data?.topCompanies && data.topCompanies.length > 0 ? (
            <div className="space-y-3">
              {data.topCompanies.map((c) => {
                const widthPct = Math.max(8, Math.round((c.count / maxCompanyCount) * 100));
                return (
                  <div key={c.company} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-ink truncate max-w-[240px]">{c.company}</span>
                      <span className="font-mono text-ink-muted">{c.count}</span>
                    </div>
                    <div className="w-full bg-paper rounded-full h-2 overflow-hidden border border-rule/50">
                      <div
                        className="bg-verdigris h-full rounded-full transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-8 text-center text-xs font-mono text-ink-muted">
              No company data available. Import LinkedIn CSV to see company distributions.
            </div>
          )}
        </div>

        {/* Relationship Type Breakdown */}
        <div className="bg-paper-surface border border-rule p-5 rounded-lg space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-serif font-bold text-ink">Relationship Categories</h2>
            <span className="text-xs font-mono text-ink-muted">Distribution</span>
          </div>

          {data?.relationshipBreakdown && data.relationshipBreakdown.length > 0 ? (
            <div className="space-y-3">
              {data.relationshipBreakdown.map((r) => (
                <div key={r.relationshipType} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-ink">{r.relationshipType.replace("_", " ")}</span>
                    <span className="font-mono text-ink-muted">
                      {r.count} ({r.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-paper rounded-full h-2 overflow-hidden border border-rule/50">
                    <div
                      className="bg-verdigris/80 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(5, r.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-xs font-mono text-ink-muted">
              No relationship data available.
            </div>
          )}
        </div>
      </div>

      {/* Network Growth Timeline */}
      <div className="bg-paper-surface border border-rule p-5 rounded-lg space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-serif font-bold text-ink">Network Growth Over Time</h2>
            <p className="text-xs text-ink-muted">Based on LinkedIn connectedOn dates</p>
          </div>
          {data?.oldestConnectionDate && data?.newestConnectionDate && (
            <span className="text-xs font-mono text-ink-muted">
              {new Date(data.oldestConnectionDate).getFullYear()} – {new Date(data.newestConnectionDate).getFullYear()}
            </span>
          )}
        </div>

        {data?.networkGrowth && data.networkGrowth.length > 0 ? (
          <div className="space-y-4">
            <div className="flex items-end gap-1.5 h-44 pt-6 border-b border-rule overflow-x-auto pb-2">
              {data.networkGrowth.slice(-24).map((g) => {
                const heightPct = Math.max(10, Math.round((g.cumulative / maxGrowthCumulative) * 100));
                return (
                  <div key={g.month} className="flex-1 min-w-[28px] flex flex-col items-center gap-1 group relative">
                    {/* Tooltip */}
                    <div className="absolute -top-8 hidden group-hover:block bg-ink text-paper text-[10px] font-mono px-2 py-0.5 rounded shadow z-10 whitespace-nowrap">
                      {g.month}: +{g.added} (Total: {g.cumulative})
                    </div>
                    <div className="w-full bg-verdigris/20 group-hover:bg-verdigris rounded-t transition-all" style={{ height: `${heightPct}%` }}>
                      <div className="bg-verdigris w-full rounded-t" style={{ height: `${Math.max(15, (g.added / (g.cumulative || 1)) * 100)}%` }} />
                    </div>
                    <span className="text-[9px] font-mono text-ink-muted rotate-45 origin-left tracking-tight">
                      {g.month?.slice(2)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-xs font-mono text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-verdigris" /> Monthly Added
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-verdigris/20" /> Cumulative Total
              </span>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-xs font-mono text-ink-muted">
            No connection timeline data recorded.
          </div>
        )}
      </div>

      {/* Relationship Health Staleness Breakdown */}
      <div className="bg-paper-surface border border-rule p-5 rounded-lg space-y-4 shadow-xs">
        <h2 className="text-base font-serif font-bold text-ink">Relationship Staleness Breakdown</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3 bg-paper border border-rule rounded text-center">
            <div className="text-xs font-mono text-verdigris uppercase">Active (&le;90d)</div>
            <div className="text-2xl font-serif font-bold text-ink mt-1">{data?.staleTrends?.active || 0}</div>
          </div>
          <div className="p-3 bg-paper border border-rule rounded text-center">
            <div className="text-xs font-mono text-ink-muted uppercase">Quiet (90-180d)</div>
            <div className="text-2xl font-serif font-bold text-ink mt-1">{data?.staleTrends?.quiet || 0}</div>
          </div>
          <div className="p-3 bg-paper border border-rule rounded text-center">
            <div className="text-xs font-mono text-amber-600 uppercase">Stale (180-365d)</div>
            <div className="text-2xl font-serif font-bold text-ink mt-1">{data?.staleTrends?.stale || 0}</div>
          </div>
          <div className="p-3 bg-paper border border-rule rounded text-center">
            <div className="text-xs font-mono text-rust uppercase">Dormant (&gt;365d)</div>
            <div className="text-2xl font-serif font-bold text-ink mt-1">{data?.staleTrends?.dormant || 0}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
