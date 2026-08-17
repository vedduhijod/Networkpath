"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth/client";

interface ReuploadReminderBannerProps {
  totalConnections?: number;
}

export function ReuploadReminderBanner({ totalConnections = 0 }: ReuploadReminderBannerProps) {
  const { authFetch } = useAuth();
  const [daysSinceUpload, setDaysSinceUpload] = useState<number | null>(null);
  const [lastUploadDateStr, setLastUploadDateStr] = useState<string | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if dismissed in sessionStorage
    const dismissed = sessionStorage.getItem("networkpath_reupload_banner_dismissed");
    if (dismissed === "true") {
      setIsDismissed(true);
      return;
    }

    // Try fetching latest connection created date from API or localStorage
    const localUploadTime = localStorage.getItem("networkpath_last_upload_timestamp");
    
    if (localUploadTime) {
      const uploadDate = new Date(localUploadTime);
      const diffTime = Math.abs(Date.now() - uploadDate.getTime());
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      setDaysSinceUpload(diffDays);
      setLastUploadDateStr(uploadDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }));
    } else {
      // Fetch latest connection to calculate age
      const checkLatestUpload = async () => {
        try {
          const res = await authFetch("/api/connections?limit=1");
          if (res.ok) {
            const data = await res.json();
            if (data.connections && data.connections.length > 0) {
              const latestConn = data.connections[0];
              const createdDate = new Date(latestConn.createdAt || latestConn.connectedOn || Date.now());
              const diffDays = Math.floor(Math.abs(Date.now() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
              setDaysSinceUpload(diffDays);
              setLastUploadDateStr(createdDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }));
            } else {
              setDaysSinceUpload(7); // Default to prompt upload if 0 connections
            }
          }
        } catch {
          setDaysSinceUpload(7);
        }
      };
      checkLatestUpload();
    }
  }, [authFetch]);

  const handleDismiss = () => {
    setIsDismissed(true);
    sessionStorage.setItem("networkpath_reupload_banner_dismissed", "true");
  };

  if (isDismissed) {
    return null;
  }

  const isOverdue = daysSinceUpload === null || daysSinceUpload >= 7;

  return (
    <div className="catalog-card p-5 border-l-4 border-l-verdigris bg-paper-surface relative overflow-hidden transition-all">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="badge-rule text-[9px] font-mono uppercase bg-verdigris/10 text-verdigris px-2 py-0.5 rounded border border-verdigris/20">
              ⚡ Weekly Sync Reminder
            </span>
            {daysSinceUpload !== null && (
              <span className="font-mono text-[10px] text-ink-muted">
                Last updated: {lastUploadDateStr ? `${lastUploadDateStr} (${daysSinceUpload}d ago)` : `${daysSinceUpload} days ago`}
              </span>
            )}
          </div>

          <h3 className="font-serif text-base font-bold text-ink">
            {isOverdue 
              ? "Re-upload your connection records to keep your graph updated" 
              : "Periodic CSV Re-upload Recommended"}
          </h3>

          <p className="text-xs text-ink-muted leading-relaxed">
            Re-uploading your LinkedIn <code className="font-mono text-[11px] bg-paper px-1 py-0.5 rounded text-ink">Connections.csv</code> every week ensures new contacts, position updates, and network distance metrics stay fresh in NetworkPath.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <button
            onClick={handleDismiss}
            className="text-xs font-mono text-ink-muted hover:text-ink transition-colors px-2 py-1"
          >
            Dismiss
          </button>
          <Link
            href="/upload"
            id="reupload-reminder-btn"
            className="btn-primary text-xs py-2 px-3.5 inline-flex items-center gap-1.5 shadow-sm"
          >
            <span>Re-upload CSV</span>
            <span className="font-mono">→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
