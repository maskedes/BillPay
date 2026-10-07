import React from 'react';

interface UploadIconProps {
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Custom Upload icon.
 * Uses currentColor so it always matches the parent's text color (theme-aware).
 */
export default function UploadIcon({ size = 24, className, style, ...rest }: UploadIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={style}
      {...rest}
    >
      <path d="M0 0h24v24H0z" fill="none" />
      <path
        fill="currentColor"
        d="M11 14a1 1 0 1 0 2 0V8h5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2h5zm.293-11.707a1 1 0 0 1 1.414 0l2.5 2.5a1 1 0 1 1-1.414 1.414L13 5.414V8h-2V5.414l-.793.793a1 1 0 1 1-1.414-1.414z"
      />
    </svg>
  );
}
