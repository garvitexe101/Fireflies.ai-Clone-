"use client";

import React from "react";

function renderInlineBold(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-semibold text-[var(--ff-text)]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

export function FormattedOutput({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-1.5 text-xs text-[var(--ff-text-secondary)] leading-relaxed">
      {lines.map((raw, idx) => {
        const line = raw.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith("### ") || line.startsWith("## ") || line.startsWith("# ")) {
          const text = line.replace(/^#{1,3}\s+/, "");
          return (
            <h4 key={idx} className="text-xs font-bold text-[var(--ff-text)] pt-1">
              {renderInlineBold(text)}
            </h4>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ") || line.startsWith("• ")) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[var(--ff-accent)] mt-0.5">•</span>
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}
