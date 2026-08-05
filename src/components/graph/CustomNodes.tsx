"use client";

import React, { memo } from "react";
import { Handle, Position, NodeProps } from "reactflow";
import { GraphNodeData } from "@/app/api/connections/graph/route";

const RELATIONSHIP_STYLES: Record<
  string,
  { badgeClass: string; badgeLabel: string }
> = {
  COLLEAGUE: {
    badgeClass: "badge-verdigris",
    badgeLabel: "Colleague",
  },
  CONFERENCE: {
    badgeClass: "badge-verdigris",
    badgeLabel: "Conference",
  },
  MUTUAL_FRIEND: {
    badgeClass: "badge-rule",
    badgeLabel: "Mutual Friend",
  },
  ALUMNI: {
    badgeClass: "badge-rule",
    badgeLabel: "Alumni",
  },
  OTHER: {
    badgeClass: "badge-rule",
    badgeLabel: "Connection",
  },
};

export const YouNode = memo(({ data }: NodeProps<GraphNodeData>) => {
  return (
    <div className="relative group focus-visible:outline-2 focus-visible:outline-[#2C4C47]">
      <div className="w-24 h-24 rounded-full bg-paper-surface border-2 border-verdigris flex flex-col items-center justify-center text-center p-2 shadow-catalog transition-transform duration-200 hover:scale-105">
        <span className="font-serif font-bold text-ink text-base tracking-tight leading-tight">
          YOU
        </span>
        <span className="text-[9px] font-mono tracking-widest text-verdigris uppercase mt-1">
          Origin Node
        </span>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="opacity-0 pointer-events-none"
      />
    </div>
  );
});
YouNode.displayName = "YouNode";

export const ConnectionNode = memo(({ data, selected }: NodeProps<GraphNodeData>) => {
  const relStyle =
    RELATIONSHIP_STYLES[data.relationshipType] || RELATIONSHIP_STYLES.OTHER;

  const initials = `${data.firstName.charAt(0)}${data.lastName.charAt(0)}`;

  return (
    <div className="relative group">
      <Handle
        type="target"
        position={Position.Top}
        className="opacity-0 pointer-events-none"
      />
      <div
        className={`p-3 rounded-md border ${
          selected
            ? "border-ink bg-paper-hover ring-2 ring-verdigris shadow-catalog-active scale-105"
            : "border-rule bg-paper-surface hover:border-ink hover:bg-paper-hover shadow-card"
        } transition-all duration-150 min-w-[160px] max-w-[210px] cursor-pointer`}
      >
        {/* Top: Avatar & Name */}
        <div className="flex items-center gap-2 mb-1.5">
          <div className="w-6 h-6 rounded-sm bg-paper border border-rule flex items-center justify-center text-ink text-[11px] font-mono font-semibold shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-serif font-medium text-ink truncate leading-tight">
              {data.firstName} {data.lastName}
            </h4>
            <span className={`inline-block mt-0.5 ${relStyle.badgeClass}`}>
              {relStyle.badgeLabel}
            </span>
          </div>
        </div>

        {/* Position */}
        {data.position && (
          <p className="text-[10px] font-sans text-ink-muted truncate">
            {data.position}
          </p>
        )}

        {/* Company */}
        {data.company && (
          <p className="text-[10px] font-mono text-verdigris font-medium truncate mt-0.5">
            @ {data.company}
          </p>
        )}
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="opacity-0 pointer-events-none"
      />
    </div>
  );
});
ConnectionNode.displayName = "ConnectionNode";
