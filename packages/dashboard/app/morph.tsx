"use client";

import { TextMorph } from "torph/react";

// torph hides its animated letters from screen readers and keeps no copy, so the text (or `spoken`) sits beside it.
export function Morph({ children, spoken, className }: { children: string; spoken?: string; className?: string }) {
  return (
    <span className={className}>
      <span className="sr-only">{spoken ?? children}</span>
      <span aria-hidden="true">
        <TextMorph as="span" respectReducedMotion>{children}</TextMorph>
      </span>
    </span>
  );
}
