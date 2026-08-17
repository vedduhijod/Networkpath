"use client";

import { useState, useCallback } from "react";
import { useAuth } from "@/lib/auth/client";
import Link from "next/link";

interface ImportSummary {
  imported: number;
  updated: number;
  skipped: number;
  errors: number;
  total: number;
  skippedPreambleLines?: number;
  parseDurationMs?: number;
  upsertDurationMs?: number;
  processingTimeMs?: number;
}

interface ParseError {
  row: number;
  message: string;
}

export default function UploadPage() {
  const { authFetch } = useAuth();
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
  const [error, setError] = useState("");

  const handleFile = useCallback((f: File) => {
    if (!f.name.toLowerCase().endsWith(".csv")) {
      setError("Please select a valid CSV file");
      return;
    }
    setFile(f);
    setError("");
    setSummary(null);
    setParseErrors([]);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) handleFile(droppedFile);
    },
    [handleFile]
  );

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setProgress(10);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      setProgress(30);

      const res = await authFetch("/api/connections/import", {
        method: "POST",
        body: formData,
      });

      setProgress(80);

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Import processing failed");
        if (data.details) {
          setParseErrors(data.details);
        }
        return;
      }

      setProgress(100);
      setSummary(data.summary);
      if (typeof window !== "undefined") {
        localStorage.setItem("networkpath_last_upload_timestamp", new Date().toISOString());
        sessionStorage.removeItem("networkpath_reupload_banner_dismissed");
      }
      if (data.errors?.length) {
        setParseErrors(data.errors);
      }
    } catch {
      setError("An unexpected error occurred during upload processing");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-rule pb-4">
        <span className="font-mono text-xs text-ink-muted uppercase tracking-widest">
          Data Ingestion
        </span>
        <h1 className="font-serif text-3xl font-bold text-ink mt-0.5">
          Import Connection Records
        </h1>
        <p className="text-ink-muted text-sm mt-1">
          Import your personal LinkedIn Connections CSV dataset to build your distance chart.
        </p>
      </div>

      {/* Instructions */}
      <div className="catalog-card p-5">
        <h3 className="font-serif font-bold text-ink text-sm mb-2">
          Instructions for Exporting LinkedIn Connections
        </h3>
        <ol className="font-mono text-xs text-ink-muted space-y-1.5 list-decimal list-inside">
          <li>Navigate to LinkedIn → <strong className="text-ink">Settings & Privacy</strong></li>
          <li>Select <strong className="text-ink">Data privacy</strong> → <strong className="text-ink">Get a copy of your data</strong></li>
          <li>Choose <strong className="text-ink">Connections</strong> and request the archive</li>
          <li>Extract the downloaded archive file and locate <strong className="text-ink">Connections.csv</strong></li>
          <li>Select or drag the file into the upload field below</li>
        </ol>
      </div>

      {/* Upload Drop Zone */}
      {!summary ? (
        <>
          <div
            className={`catalog-card border-2 border-dashed p-10 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-verdigris bg-paper-hover"
                : file
                ? "border-verdigris bg-paper-surface"
                : "border-rule hover:border-ink hover:bg-paper-hover/50"
            }`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById("csv-input")?.click()}
            id="upload-dropzone"
            tabIndex={0}
            aria-label="Upload CSV file dropzone"
          >
            <input
              type="file"
              id="csv-input"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />

            {file ? (
              <div className="space-y-1">
                <p className="font-serif font-bold text-ink text-base">{file.name}</p>
                <p className="font-mono text-xs text-verdigris">
                  {(file.size / 1024).toFixed(1)} KB — File ready for import
                </p>
                <p className="font-mono text-[10px] text-ink-muted pt-2">
                  Click or drag another file to replace
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="font-serif font-semibold text-ink text-base">
                  Drop your Connections.csv file here
                </p>
                <p className="font-mono text-xs text-ink-muted">
                  or click to select file from your computer
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded bg-rust/10 border border-rust/30 text-rust font-mono text-xs">
              {error}
            </div>
          )}

          {file && (
            <div className="flex items-center gap-3 font-mono text-xs">
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="btn-primary py-2 px-4"
                id="upload-submit"
              >
                {isUploading ? "Importing connections..." : "Import connections"}
              </button>
              <button
                onClick={() => {
                  setFile(null);
                  setError("");
                }}
                className="btn-secondary py-2 px-4"
              >
                Cancel import
              </button>
            </div>
          )}

          {/* Progress Indicator */}
          {isUploading && (
            <div className="space-y-1 font-mono text-xs">
              <div className="h-2 bg-paper-surface border border-rule rounded-sm overflow-hidden">
                <div
                  className="h-full bg-verdigris transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-ink-muted text-[10px]">Processing dataset...</p>
            </div>
          )}
        </>
      ) : (
        /* Results Section */
        <div className="space-y-4">
          <div className="catalog-card p-6 space-y-4">
            <div className="border-b border-rule pb-3">
              <span className="badge-verdigris text-[10px]">SUCCESS</span>
              <h3 className="font-serif font-bold text-ink text-xl mt-1">
                Import Process Complete
              </h3>
              <p className="font-mono text-xs text-ink-muted">
                {summary.total} total rows processed from file.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-center">
              <div className="p-3 bg-paper border border-rule rounded">
                <p className="text-xl font-bold text-verdigris">{summary.imported}</p>
                <p className="text-[10px] text-ink-muted mt-0.5">IMPORTED</p>
              </div>
              <div className="p-3 bg-paper border border-rule rounded">
                <p className="text-xl font-bold text-ink">{summary.updated}</p>
                <p className="text-[10px] text-ink-muted mt-0.5">UPDATED</p>
              </div>
              <div className="p-3 bg-paper border border-rule rounded">
                <p className="text-xl font-bold text-ink-muted">{summary.skipped}</p>
                <p className="text-[10px] text-ink-muted mt-0.5">SKIPPED</p>
              </div>
              <div className="p-3 bg-paper border border-rule rounded">
                <p className="text-xl font-bold text-rust">{summary.errors}</p>
                <p className="text-[10px] text-ink-muted mt-0.5">ERRORS</p>
              </div>
            </div>

            {summary.processingTimeMs !== undefined && (
              <div className="p-3 bg-paper border border-rule rounded font-mono text-xs text-ink-muted space-y-1">
                <p className="text-ink font-semibold">Execution Metrics:</p>
                <p>• Total time: {summary.processingTimeMs} ms</p>
                <p>• CSV Parse: {summary.parseDurationMs} ms</p>
                <p>• Database Upsert: {summary.upsertDurationMs} ms</p>
              </div>
            )}
          </div>

          {/* Warnings / Errors */}
          {parseErrors.length > 0 && (
            <div className="catalog-card p-5">
              <h4 className="font-mono text-xs font-semibold text-rust mb-2">
                Import Warnings ({parseErrors.length})
              </h4>
              <div className="space-y-1 max-h-48 overflow-y-auto font-mono text-xs text-ink-muted">
                {parseErrors.map((err, i) => (
                  <div key={i} className="flex gap-2">
                    <span className="text-rust">Row {err.row}:</span>
                    <span>{err.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-3 font-mono text-xs">
            <Link href="/connections" className="btn-primary py-2 px-4" id="view-connections">
              View connection index
            </Link>
            <button
              onClick={() => {
                setFile(null);
                setSummary(null);
                setParseErrors([]);
                setProgress(0);
              }}
              className="btn-secondary py-2 px-4"
            >
              Import another CSV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
