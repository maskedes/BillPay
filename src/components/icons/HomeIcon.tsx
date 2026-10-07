import React from 'react';

interface HomeIconProps {
  size?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Custom Home icon.
 * Uses currentColor so it always matches the parent's text color (theme-aware).
 */
export default function HomeIcon({ size = 24, className, style, ...rest }: HomeIconProps) {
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
        fillRule="evenodd"
        d="M12.707 2.293a1 1 0 0 0-1.414 0l-7 7l-2 2a1 1 0 1 0 1.414 1.414L4 12.414V19a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-6.586l.293.293a1 1 0 0 0 1.414-1.414z"
        clipRule="evenodd"
      />
    </svg>
  );
}
