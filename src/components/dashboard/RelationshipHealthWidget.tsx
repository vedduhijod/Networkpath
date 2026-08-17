"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/client";

interface StaleConnection {
  id: string;
  firstName: string;
  lastName: string;
  company: string | null;
  position: string | null;
  relationshipType: string;
  lastInteractionAt: string | null;
  connectedOn: string | null;
  aiReconnectTip: string | null;
  daysSinceInteraction: number;
}

export function RelationshipHealthWidget() {
  const { authFetch } = useAuth();
  const queryClient = useQueryClient();
  const [tips, setTips] = useState<Record<string, string>>({});
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  // Fetch stale connections (> 6 months)
  const { data, isLoading } = useQuery({
    queryKey: ["stale-connections"],
    queryFn: async () => {
      const res = await authFetch("/api/connections/stale?months=6");
      if (!res.ok) throw new Error("Failed to fetch stale connections");
      return res.json() as Promise<{
        count: number;
        connections: StaleConnection[];
      }>;
    },
  });

  // Log interaction today
  const logInteractionMutation = useMutation({
    mutationFn: async (connectionId: string) => {
      const res = await authFetch(`/api/connections/${connectionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lastInteractionAt: new Date().toISOString(),
        }),
      });
      if (!res.ok) throw new Error("Failed to log interaction");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stale-connections"] });
      queryClient.invalidateQueries({ queryKey: ["network-graph"] });
    },
  });

  // Generate AI Reconnect Tip via Gemini
  const handleGetTip = async (conn: StaleConnection) => {
    setGeneratingId(conn.id);
    try {
      const res = await authFetch("/api/ai/relationship-reconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: conn.id }),
      });
      if (res.ok) {
        const result = await res.json();
        setTips((prev) => ({ ...prev, [conn.id]: result.tip }));
      }
    } finally {
      setGeneratingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="catalog-card p-5">
        <div className="w-48 h-5 bg-paper rounded animate-pulse mb-3" />
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-14 bg-paper rounded border border-rule" />
          ))}
        </div>
      </div>
    );
  }

  const connections = data?.connections || [];

  if (connections.length === 0) {
    return (
      <div className="catalog-card p-5">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="w-2 h-2 rounded-full bg-verdigris" />
          <h3 className="font-serif text-base font-bold text-ink">
            Relationship Health Index
          </h3>
        </div>
        <p className="text-xs font-mono text-ink-muted">
          All connection records up to date. No inactive relationships exceeding 6 months.
        </p>
      </div>
    );
  }

  return (
    <div className="catalog-card p-5">
      <div className="flex items-center justify-between mb-4 border-b border-rule pb-2.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-rust" />
          <h3 className="font-serif text-base font-bold text-ink">
            Inactive Connection Log ({connections.length})
          </h3>
        </div>
        <span className="badge-rust font-mono text-[10px]">
          &gt; 180 Days Cold
        </span>
      </div>

      <div className="space-y-2.5">
        {connections.slice(0, 5).map((conn) => {
          const currentTip = tips[conn.id] || conn.aiReconnectTip;

          return (
            <div
              key={conn.id}
              className="p-3 rounded-md bg-paper border border-rule hover:border-ink transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-sm bg-paper-surface border border-rule flex items-center justify-center text-rust font-mono text-xs font-semibold shrink-0">
                    {conn.firstName.charAt(0)}
                    {conn.lastName.charAt(0)}
                  </div>
                  <div>
                    <h4 className="text-xs font-serif font-medium text-ink">
                      {conn.firstName} {conn.lastName}
                    </h4>
                    <p className="text-[11px] font-sans text-ink-muted truncate">
                      {conn.position || "Member"} {conn.company && `@ ${conn.company}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-mono text-rust font-medium">
                    {(conn as any).stalenessText || (conn.daysSinceInteraction !== null ? `${conn.daysSinceInteraction}d inactive` : "No date")}
                  </span>

                  <button
                    onClick={() => logInteractionMutation.mutate(conn.id)}
                    disabled={logInteractionMutation.isPending}
                    className="btn-secondary text-xs py-1 px-2 font-mono"
                    title="Log interaction today"
                  >
                    Log interaction
                  </button>

                  <button
                    onClick={() => handleGetTip(conn)}
                    disabled={generatingId === conn.id}
                    className="btn-ghost text-xs py-1 px-2 font-mono text-verdigris hover:text-ink"
                  >
                    {generatingId === conn.id ? "Analyzing..." : "Reconnect tip"}
                  </button>
                </div>
              </div>

              {currentTip && (
                <div className="mt-2 pt-2 border-t border-rule font-mono text-xs text-ink-muted flex items-start gap-1.5">
                  <span className="text-verdigris font-semibold">NOTE:</span>
                  <span className="font-sans text-ink">{currentTip}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
