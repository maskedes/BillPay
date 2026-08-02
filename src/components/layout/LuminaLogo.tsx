'use client';

import React from 'react';

interface LuminaLogoProps {
  /** Width of the logo in pixels */
  size?: number;
  /** Show text alongside the silhouette */
  showText?: boolean;
  /** Show only the silhouette icon (for favicon) */
  iconOnly?: boolean;
  /** Custom className */
  className?: string;
  /** Custom inline styles */
  style?: React.CSSProperties;
}

/**
 * LuminaLogo — Pure code-based logo component.
 *
 * The silhouette is drawn entirely with SVG path data so there is
 * zero dependency on external image files.
 */
export default function LuminaLogo({
  size = 64,
  showText = true,
  iconOnly = false,
  className,
  style,
}: LuminaLogoProps) {
  const viewBox = iconOnly ? '0 0 64 64' : '0 0 260 80';

  /* ── silhouette path ────────────────────────────────────────── */
  /* Seated woman, leaning back on her hands, knees up, ponytail   */
  const silhouette = (
    <g transform="translate(2, 0)">
      {/* ── Head ── */}
      <ellipse cx="34" cy="12.5" rx="9" ry="10.5" fill="currentColor" />

      {/* ── Ponytail ── */}
      <path
        d={`
          M25.5 7
          C21 3, 16 6, 15 12
          C14 18, 16 24, 20 27
          C22 28.5, 24 27, 24.5 24
          C25 20, 24 15, 25.5 11
          Z
        `}
        fill="currentColor"
      />

      {/* ── Neck ── */}
      <path
        d={`
          M30 22 L38 22
          L39 28 L29 28
          Z
        `}
        fill="currentColor"
      />

      {/* ── Torso (leaning back) ── */}
      <path
        d={`
          M29 28
          C26 34, 23 40, 20 48
          L17 56
          C15.5 60, 18 63, 22 64
          L46 64
          C50 63, 52 60, 50.5 56
          L47 48
          C44 40, 41 34, 38 28
          Z
        `}
        fill="currentColor"
      />

      {/* ── Left arm (behind, supporting) ── */}
      <path
        d={`
          M20 48
          L14 54
          C11 58, 10 63, 12 67
          L15 70
          C17 71.5, 20 71, 21 68.5
          L24 62
          C25 58, 23 53, 21 50
          Z
        `}
        fill="currentColor"
      />

      {/* ── Right arm (behind, supporting) ── */}
      <path
        d={`
          M47 48
          L53 54
          C56 58, 57 63, 55 67
          L52 70
          C50 71.5, 47 71, 46 68.5
          L43 62
          C42 58, 44 53, 46 50
          Z
        `}
        fill="currentColor"
      />

      {/* ── Hips / seat ── */}
      <path
        d={`
          M20 56
          C17 60, 15 64, 14 68
          L13 74
          C12.5 78, 15 80, 18 80
          L50 80
          C53 80, 55.5 78, 55 74
          L54 68
          C53 64, 51 60, 48 56
          Z
        `}
        fill="currentColor"
      />

      {/* ── Left leg (bent, thigh going up-left, knee high) ── */}
      <path
        d={`
          M18 80
          L12 84
          C9 87, 7 91, 8 95
          L10 98
          C12 100, 15 100, 16.5 98
          L18 94
          C19 91, 18 88, 16.5 85
          L15 82
          Z
        `}
        fill="currentColor"
      />

      {/* ── Right leg (bent, thigh going right, knee high) ── */}
      <path
        d={`
          M50 80
          L56 84
          C59 87, 61 91, 60 95
          L58 98
          C56 100, 53 100, 51.5 98
          L50 94
          C49 91, 50 88, 51.5 85
          L53 82
          Z
        `}
        fill="currentColor"
      />

      {/* ── Left foot ── */}
      <path
        d={`
          M8 95
          L4 98
          C2.5 99, 2 102, 4 103.5
          L12 105
          C14.5 105, 16 103, 15.5 101
          L13 99
          L10 97
          Z
        `}
        fill="currentColor"
      />

      {/* ── Right foot ── */}
      <path
        d={`
          M60 95
          L64 98
          C65.5 99, 66 102, 64 103.5
          L56 105
          C53.5 105, 52 103, 52.5 101
          L55 99
          L58 97
          Z
        `}
        fill="currentColor"
      />
    </g>
  );

  /* ── Full logo (icon + text) ──────────────────────────────── */
  if (showText && !iconOnly) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        width={size * (260 / 80)}
        height={size}
        className={className}
        style={style}
        role="img"
        aria-label="Lumina Pornz logo"
      >
        {/* Silhouette */}
        <g transform="translate(0, 0) scale(0.62)">{silhouette}</g>

        {/* "Lumina" — bold red */}
        <text
          x="108"
          y="46"
          fontFamily="'Arial Black', 'Impact', Arial, sans-serif"
          fontWeight="900"
          fontSize="42"
          fill="#E63946"
          letterSpacing="1"
        >
          Lumina
        </text>

        {/* "pornz" — smaller black */}
        <text
          x="108"
          y="68"
          fontFamily="'Arial Black', 'Impact', Arial, sans-serif"
          fontWeight="700"
          fontSize="17"
          fill="currentColor"
          letterSpacing="3"
        >
          pornz
        </text>
      </svg>
    );
  }

  /* ── Icon only (for favicon, nav badges, etc.) ───────────── */
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={size}
      height={size}
      className={className}
      style={style}
      role="img"
      aria-label="Lumina Pornz icon"
    >
      {silhouette}
    </svg>
  );
}
