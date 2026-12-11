import React from "react";

interface AccentProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Renders accent words in Nohemi Bold (700) in red (#d20c0c), no italic.
 */
export function Accent({ children, className = "" }: AccentProps) {
  return <span className={`t-accent ${className}`.trim()}>{children}</span>;
}
