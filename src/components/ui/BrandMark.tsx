import React from "react";

interface BrandMarkProps {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
  transparent?: boolean;
  altText?: string;
  className?: string;
}

/**
 * Renders the official user-provided PRISMIX Cloud Recall SVG assets intact:
 * - Full lockup: /brand/logo-cloud.svg (viewBox 0 0 2048 2048)
 * - Compact emblem: /brand/logo-mark.svg (viewBox 0 0 2048 2048)
 *
 * Uses a dark graphite plate token (--logo-plate-bg) in light mode so the SVG's
 * native white-to-grey wordmark preserves strong contrast without altering the SVG file.
 */
export function BrandMark({
  compact = false,
  size = "md",
  transparent = false,
  altText = "PRISMIX Cloud Recall",
  className = "",
}: BrandMarkProps) {
  if (compact) {
    return (
      <span
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md select-none ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-mark.svg"
          alt={altText}
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 object-contain"
        />
      </span>
    );
  }

  const boxDims =
    size === "lg"
      ? "h-16 w-44 px-3 py-1"
      : size === "sm"
        ? "h-9 w-32 px-2 py-0.5"
        : "h-11 w-40 px-2.5 py-1";

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-md ${
        transparent ? "bg-transparent" : "bg-[var(--logo-plate-bg)]"
      } select-none ${boxDims} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-cloud.svg"
        alt={altText}
        width={180}
        height={180}
        className="h-[210%] w-auto max-w-none object-contain"
      />
    </span>
  );
}
