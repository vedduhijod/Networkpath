"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth/client";
import Link from "next/link";

interface Connection {
  id: string;
  firstName: string;
  lastName: string;
  linkedinUrl: string;
  email: string | null;
  company: string | null;
  position: string | null;
  connectedOn: string | null;
  relationshipType: string;
  notes: string | null;
  lastInteractionAt: string | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const RELATIONSHIP_TYPES = [
  { value: "", label: "All Classifications" },
  { value: "COLLEAGUE", label: "Colleague" },
  { value: "CONFERENCE", label: "Conference" },
  { value: "MUTUAL_FRIEND", label: "Mutual Friend" },
  { value: "ALUMNI", label: "Alumni" },
  { value: "OTHER", label: "Other" },
];

export default function ConnectionsPage() {
  const { authFetch } = useAuth();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [relationship, setRelationship] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editNotes, setEditNotes] = useState("");
  const [editRelType, setEditRelType] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const fetchConnections = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        sortBy: "connectedOn",
        sortOrder: "desc",
      });
      if (search) params.set("search", search);
      if (relationship) params.set("relationship", relationship);

      const res = await authFetch(`/api/connections?${params}`);
      if (res.ok) {
        const data = await res.json();
        setConnections(data.connections);
        setPagination(data.pagination);
      }
    } catch {
      // Handle error silently
    } finally {
      setIsLoading(false);
    }
  }, [authFetch, page, search, relationship]);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const handleExpand = (conn: Connection) => {
    if (expandedId === conn.id) {
      setExpandedId(null);
    } else {
      setExpandedId(conn.id);
      setEditNotes(conn.notes || "");
      setEditRelType(conn.relationshipType);
    }
  };

  const handleSave = async (id: string) => {
    setIsSaving(true);
    try {
      const res = await authFetch(`/api/connections/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: editNotes,
          relationshipType: editRelType,
          lastInteractionAt: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setConnections((prev) =>
          prev.map((c) => (c.id === id ? { ...c, ...data.connection } : c))
        );
        setExpandedId(null);
      }
    } catch {
      // Handle error
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-rule pb-4">
        <span className="font-mono text-xs text-ink-muted uppercase tracking-widest">
          Catalog Register
        </span>
        <h1 className="font-serif text-3xl font-bold text-ink mt-0.5">
          Connection Index Records
        </h1>
        <p className="text-ink-muted text-sm mt-1">
          {pagination
            ? `${pagination.total.toLocaleString()} total connection records on file`
            : "Loading filed index records..."}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search records by name, organization, or title..."
            className="input-field py-2 font-mono text-xs"
            id="connection-search"
            aria-label="Search connection records"
          />
        </div>
        <select
          value={relationship}
          onChange={(e) => {
            setRelationship(e.target.value);
            setPage(1);
          }}
          className="input-field w-full sm:w-56 font-mono text-xs py-2"
          id="relationship-filter"
          aria-label="Filter by relationship classification"
        >
          {RELATIONSHIP_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </div>

      {/* Connections list */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="catalog-card p-4 h-16 animate-pulse bg-paper" />
          ))}
        </div>
      ) : connections.length === 0 ? (
        <div className="catalog-card p-10 text-center max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-sm bg-paper border border-rule flex items-center justify-center mx-auto mb-3 text-ink-muted font-mono font-bold">
            Ø
          </div>
          <h3 className="font-serif text-lg font-bold text-ink mb-1">
            {search || relationship ? "No matching records found" : "No connection records on file"}
          </h3>
          <p className="text-ink-muted text-xs mb-4">
            {search || relationship
              ? "Adjust your search term or classification filters."
              : "Import your Connections CSV file to populate the index."}
          </p>
          {!search && !relationship && (
            <Link href="/upload" className="btn-primary text-xs">
              Import Connections CSV
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {connections.map((conn) => (
            <div
              key={conn.id}
              className={`catalog-card transition-colors ${
                expandedId === conn.id ? "border-ink bg-paper-hover" : ""
              }`}
            >
              {/* Main row */}
              <button
                className="w-full p-3.5 flex items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-[#2C4C47]"
                onClick={() => handleExpand(conn)}
                id={`connection-${conn.id}`}
                aria-expanded={expandedId === conn.id}
                aria-label={`View details for ${conn.firstName} ${conn.lastName}`}
              >
                {/* Avatar / Initials */}
                <div className="w-8 h-8 rounded-sm bg-paper border border-rule flex items-center justify-center text-ink text-xs font-mono font-semibold shrink-0">
                  {conn.firstName.charAt(0)}
                  {conn.lastName.charAt(0)}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-serif font-semibold text-ink text-sm truncate">
                      {conn.firstName} {conn.lastName}
                    </p>
                    <span className="badge-rule text-[10px]">
                      {conn.relationshipType.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs font-sans text-ink-muted truncate">
                    {[conn.position, conn.company].filter(Boolean).join(" @ ") ||
                      "Position unspecified"}
                  </p>
                </div>

                {/* Connected date */}
                <div className="hidden sm:block text-right shrink-0 font-mono text-xs">
                  <p className="text-ink-muted text-[10px]">CONNECTED</p>
                  <p className="text-ink text-xs">{formatDate(conn.connectedOn)}</p>
                </div>

                {/* Expand chevron */}
                <span className="font-mono text-xs text-ink-muted">
                  {expandedId === conn.id ? "▲" : "▼"}
                </span>
              </button>

              {/* Expanded Record Drawer */}
              {expandedId === conn.id && (
                <div className="px-4 pb-4 border-t border-rule pt-3 bg-paper space-y-3 animate-settle-in">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs border-b border-rule pb-3">
                    {conn.email && (
                      <div>
                        <span className="text-ink-muted block text-[10px]">EMAIL:</span>
                        <span className="text-ink">{conn.email}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-ink-muted block text-[10px]">LINKEDIN PROFILE:</span>
                      <a
                        href={conn.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-verdigris hover:underline"
                      >
                        View Profile →
                      </a>
                    </div>
                  </div>

                  {/* Edit section */}
                  <div className="space-y-3">
                    <div>
                      <label className="block font-mono text-xs text-ink-muted mb-1">
                        RELATIONSHIP CLASSIFICATION
                      </label>
                      <select
                        value={editRelType}
                        onChange={(e) => setEditRelType(e.target.value)}
                        className="input-field font-mono text-xs py-1.5"
                      >
                        {RELATIONSHIP_TYPES.filter((t) => t.value).map(
                          (type) => (
                            <option key={type.value} value={type.value}>
                              {type.label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-xs text-ink-muted mb-1">
                        FIELD NOTES & CONTEXT
                      </label>
                      <textarea
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="input-field text-xs py-2 min-h-[70px] resize-y font-sans"
                        placeholder="Add field notes about where you met or shared mutual context..."
                      />
                    </div>
                    <div className="flex items-center gap-2 justify-end pt-1">
                      <button
                        onClick={() => setExpandedId(null)}
                        className="btn-secondary text-xs py-1.5 px-3 font-mono"
                      >
                        Close record
                      </button>
                      <button
                        onClick={() => handleSave(conn.id)}
                        disabled={isSaving}
                        className="btn-primary text-xs py-1.5 px-3 font-mono"
                        id={`save-connection-${conn.id}`}
                      >
                        {isSaving ? "Saving..." : "Save field notes"}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 font-mono text-xs border-t border-rule pt-4">
          <p className="text-ink-muted">
            Page {pagination.page} of {pagination.totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={pagination.page <= 1}
              className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-40"
              id="pagination-prev"
            >
              Previous page
            </button>
            <button
              onClick={() =>
                setPage((p) => Math.min(pagination.totalPages, p + 1))
              }
              disabled={pagination.page >= pagination.totalPages}
              className="btn-secondary text-xs py-1.5 px-3 disabled:opacity-40"
              id="pagination-next"
            >
              Next page
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
