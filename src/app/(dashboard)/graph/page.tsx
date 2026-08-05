"use client";

import React, { useState, useMemo, useCallback } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  Panel,
  BackgroundVariant,
} from "reactflow";
import "reactflow/dist/style.css";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth/client";
import { YouNode, ConnectionNode } from "@/components/graph/CustomNodes";
import { GraphNodeData } from "@/app/api/connections/graph/route";
import Link from "next/link";
import { useRouter } from "next/navigation";

const nodeTypes = {
  youNode: YouNode,
  connectionNode: ConnectionNode,
};

const RELATIONSHIP_TYPES = [
  { value: "ALL", label: "All Connections" },
  { value: "COLLEAGUE", label: "Colleague" },
  { value: "CONFERENCE", label: "Conference" },
  { value: "MUTUAL_FRIEND", label: "Mutual Friend" },
  { value: "ALUMNI", label: "Alumni" },
  { value: "OTHER", label: "Other" },
];

export default function GraphPage() {
  const { authFetch } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRelType, setSelectedRelType] = useState("ALL");
  const [showHelpGuide, setShowHelpGuide] = useState(true);
  const [selectedNodeData, setSelectedNodeData] = useState<{
    id: string;
    data: GraphNodeData;
  } | null>(null);

  const [editNotes, setEditNotes] = useState("");
  const [editRelType, setEditRelType] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Fetch graph data
  const { data, isLoading, error } = useQuery({
    queryKey: ["network-graph"],
    queryFn: async () => {
      const res = await authFetch("/api/connections/graph");
      if (!res.ok) throw new Error("Failed to load graph data");
      return res.json() as Promise<{
        nodes: Node<GraphNodeData>[];
        edges: Edge[];
        stats: { totalConnections: number };
      }>;
    },
  });

  // Filter and highlight nodes based on search & relationship filter
  const filteredNodes = useMemo(() => {
    if (!data?.nodes) return [];
    const query = searchQuery.trim().toLowerCase();

    return data.nodes.map((node) => {
      if (node.id === "you") return node;

      const name = `${node.data.firstName} ${node.data.lastName}`.toLowerCase();
      const company = (node.data.company || "").toLowerCase();
      const position = (node.data.position || "").toLowerCase();

      const matchesSearch =
        !query ||
        name.includes(query) ||
        company.includes(query) ||
        position.includes(query);

      const matchesType =
        selectedRelType === "ALL" ||
        node.data.relationshipType === selectedRelType;

      const isMatch = matchesSearch && matchesType;

      return {
        ...node,
        style: {
          ...node.style,
          opacity: isMatch ? 1 : 0.15,
          transition: "opacity 0.2s ease",
        },
      };
    });
  }, [data?.nodes, searchQuery, selectedRelType]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node<GraphNodeData>) => {
      if (node.id === "you") return;
      setSelectedNodeData({ id: node.id, data: node.data });
      setEditNotes(node.data.notes || "");
      setEditRelType(node.data.relationshipType || "OTHER");
    },
    []
  );

  const handleSaveConnection = async () => {
    if (!selectedNodeData) return;
    setIsSaving(true);
    try {
      const res = await authFetch(`/api/connections/${selectedNodeData.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: editNotes,
          relationshipType: editRelType,
          lastInteractionAt: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ["network-graph"] });
        setSelectedNodeData((prev) =>
          prev
            ? {
                ...prev,
                data: {
                  ...prev.data,
                  notes: editNotes,
                  relationshipType: editRelType,
                  lastInteractionAt: new Date().toISOString(),
                },
              }
            : null
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestIntro = (bridgeId: string) => {
    router.push(`/intro-requests?bridgeId=${bridgeId}`);
  };

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-8rem)] flex flex-col items-center justify-center bg-paper rounded-md border border-rule">
        <div className="w-8 h-8 rounded-full border-2 border-rule border-t-verdigris animate-spin mb-3" />
        <p className="font-mono text-xs text-ink-muted uppercase tracking-widest">
          Rendering distance chart...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="catalog-card p-10 text-center max-w-lg mx-auto mt-8">
        <h3 className="font-serif text-lg font-bold text-ink mb-2">
          Unable to load graph chart
        </h3>
        <p className="text-ink-muted text-sm mb-6">
          Could not establish connection to the database.
        </p>
        <button
          onClick={() => queryClient.invalidateQueries({ queryKey: ["network-graph"] })}
          className="btn-primary"
        >
          Reload Chart
        </button>
      </div>
    );
  }

  if (data.stats.totalConnections === 0) {
    return (
      <div className="catalog-card p-10 text-center max-w-lg mx-auto mt-8">
        <div className="w-12 h-12 rounded-sm bg-paper border border-rule flex items-center justify-center mx-auto mb-4 text-verdigris font-mono font-bold">
          00
        </div>
        <h3 className="font-serif text-xl font-bold text-ink mb-2">
          No Connection Records Filed
        </h3>
        <p className="text-ink-muted text-sm mb-6">
          Import your LinkedIn Connections CSV file to render your distance chart centered around you.
        </p>
        <Link href="/upload" className="btn-primary">
          Import Connections CSV
        </Link>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100vh-7rem)] w-full rounded-md border border-rule overflow-hidden bg-paper bg-chart-grid">
      {/* Top-Left Compass Rose Ornament */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none flex items-center gap-2 text-ink-muted/60 select-none">
        <svg
          className="w-10 h-10 stroke-current fill-none"
          viewBox="0 0 100 100"
          strokeWidth="1.5"
        >
          <circle cx="50" cy="50" r="45" strokeDasharray="2 2" />
          <circle cx="50" cy="50" r="30" strokeDasharray="1 3" />
          <path d="M50 5 L50 95 M5 50 L95 50" />
          <path d="M50 20 L55 45 L50 50 L45 45 Z" fill="currentColor" />
          <path d="M50 80 L55 55 L50 50 L45 55 Z" stroke="currentColor" />
          <path d="M20 50 L45 45 L50 50 L45 55 Z" stroke="currentColor" />
          <path d="M80 50 L55 45 L50 50 L55 55 Z" fill="currentColor" />
          <text x="47" y="15" className="font-mono text-[9px] fill-current">N</text>
        </svg>
        <div className="font-mono text-[10px] uppercase tracking-widest leading-tight hidden sm:block">
          <p className="font-semibold text-ink-muted">Distance Chart</p>
          <p className="text-[9px]">Coordinates: Origin (0,0)</p>
        </div>
      </div>

      {/* Field Notes Guide Drawer */}
      <div className="absolute bottom-36 left-4 z-20 max-w-xs w-full">
        {showHelpGuide ? (
          <div className="catalog-card p-3.5 bg-paper-surface/95 border-rule shadow-catalog animate-settle-in">
            <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-rule">
              <span className="font-mono text-xs font-semibold text-ink uppercase tracking-wider flex items-center gap-1.5">
                Chart Legend & Instructions
              </span>
              <button
                onClick={() => setShowHelpGuide(false)}
                className="text-ink-muted hover:text-ink font-mono text-[10px] px-1.5 py-0.5 rounded border border-rule hover:bg-paper-hover"
                aria-label="Hide guide"
              >
                Dismiss
              </button>
            </div>
            <div className="font-sans text-xs text-ink-muted space-y-1 leading-normal">
              <p>
                • <strong className="text-ink">Origin (&quot;YOU&quot;)</strong>: Central account hub.
              </p>
              <p>
                • <strong className="text-ink">Distance Ring</strong>: Concentric 1st-degree connection records.
              </p>
              <p>
                • <strong className="text-ink">Record Card</strong>: Click any person to view or edit their filed catalog record.
              </p>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowHelpGuide(true)}
            className="btn-secondary text-xs py-1 px-2.5 font-mono bg-paper-surface shadow-card text-ink"
          >
            Show Chart Legend
          </button>
        )}
      </div>

      {/* React Flow Navigational Canvas */}
      <ReactFlow
        nodes={filteredNodes}
        edges={data.edges}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={1.5}
        defaultEdgeOptions={{
          style: { stroke: "#A9A398", strokeWidth: 1.25, strokeDasharray: "3 3" },
        }}
      >
        <Background variant={BackgroundVariant.Cross} gap={36} size={2} color="#A9A398" />
        <Controls position="bottom-left" className="!bg-paper-surface !border-rule !rounded-md overflow-hidden !shadow-card !text-ink" />
        <MiniMap
          nodeColor={(node) => (node.id === "you" ? "#4C7A73" : "#A9A398")}
          maskColor="rgba(232, 230, 222, 0.7)"
          className="!bg-paper-surface !border-rule !rounded-md shadow-card"
        />

        {/* Top Right Filter & Search Bar */}
        <Panel position="top-right" className="flex flex-col gap-2 max-w-sm w-full">
          {/* Search bar */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by name, company, or role..."
              className="input-field py-2 text-xs font-mono bg-paper-surface/95 shadow-card"
              id="graph-search-input"
              aria-label="Filter network graph"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink font-mono text-xs font-bold"
                aria-label="Clear search input"
              >
                ✕
              </button>
            )}
          </div>

          {/* Relationship Filter Pills */}
          <div className="flex flex-wrap gap-1 p-1.5 rounded-md bg-paper-surface/95 border border-rule shadow-card">
            {RELATIONSHIP_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => setSelectedRelType(type.value)}
                className={`px-2 py-0.5 rounded-sm font-mono text-[11px] transition-colors ${
                  selectedRelType === type.value
                    ? "bg-verdigris text-paper font-semibold shadow-sm"
                    : "bg-paper text-ink-muted hover:text-ink hover:bg-paper-hover"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </Panel>
      </ReactFlow>

      {/* Side Detail Panel — Catalog Index Card */}
      {selectedNodeData && (
        <div className="absolute top-0 right-0 h-full w-80 sm:w-96 bg-paper-surface border-l border-rule z-30 p-5 flex flex-col shadow-catalog animate-settle-in">
          {/* Header */}
          <div className="flex items-center justify-between mb-4 border-b border-rule pb-3">
            <div>
              <span className="font-mono text-[10px] text-ink-muted uppercase tracking-widest">
                Catalog Index Record
              </span>
              <h3 className="font-serif font-bold text-ink text-lg truncate">
                {selectedNodeData.data.firstName} {selectedNodeData.data.lastName}
              </h3>
            </div>
            <button
              onClick={() => setSelectedNodeData(null)}
              className="w-7 h-7 rounded border border-rule bg-paper hover:bg-paper-hover text-ink flex items-center justify-center font-mono text-xs transition-colors"
              aria-label="Close catalog card drawer"
            >
              ✕
            </button>
          </div>

          {/* Record Details Body */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="p-3 bg-paper border border-rule rounded-md space-y-1.5 font-mono text-xs">
              <div className="flex justify-between">
                <span className="text-ink-muted">POSITION:</span>
                <span className="text-ink font-sans font-medium text-right truncate max-w-[180px]">
                  {selectedNodeData.data.position || "Unspecified"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">ORGANIZATION:</span>
                <span className="text-verdigris font-medium text-right truncate max-w-[180px]">
                  {selectedNodeData.data.company || "Unspecified"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">DEGREE:</span>
                <span className="text-ink font-semibold">1ST DEGREE</span>
              </div>
            </div>

            {selectedNodeData.data.linkedinUrl && (
              <a
                href={selectedNodeData.data.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-verdigris hover:underline"
              >
                <span>View LinkedIn Profile →</span>
              </a>
            )}

            <div className="space-y-3 pt-2">
              <div>
                <label className="block font-mono text-xs text-ink-muted mb-1">
                  RELATIONSHIP CLASSIFICATION
                </label>
                <select
                  value={editRelType}
                  onChange={(e) => setEditRelType(e.target.value)}
                  className="input-field font-mono text-xs py-2"
                >
                  {RELATIONSHIP_TYPES.filter((t) => t.value !== "ALL").map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-xs text-ink-muted mb-1">
                  FIELD NOTES & CONTEXT
                </label>
                <textarea
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  rows={4}
                  className="input-field text-xs py-2 resize-y font-sans"
                  placeholder="Record notes on where you met or shared mutual context..."
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={handleSaveConnection}
                disabled={isSaving}
                className="btn-primary text-xs py-2 w-full"
              >
                {isSaving ? "Saving..." : "Log field notes"}
              </button>
            </div>

            <div className="pt-4 border-t border-rule space-y-2">
              <p className="text-xs font-mono text-ink-muted">
                Need an introduction through {selectedNodeData.data.firstName}?
              </p>
              <button
                onClick={() => handleRequestIntro(selectedNodeData.id)}
                className="btn-secondary text-xs w-full py-2 flex items-center justify-center gap-2"
              >
                Request introduction via {selectedNodeData.data.firstName}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
