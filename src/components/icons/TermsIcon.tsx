import React from 'react';

export default function TermsIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
    >
      <path d="M0 0h24v24H0z" fill="none" />
      <path fill="currentColor" d="M8.1 12.3c.1.1.3.3.5.3c.2.1.4.1.6.1s.4 0 .6-.1s.4-.2.5-.3l3-3c.3-.3.5-.7.5-1.1s-.2-.8-.5-1.1L9.7 3.5c-.1-.2-.3-.3-.5-.3H5c-.4 0-.8.4-.8.8v4.2c0 .2.1.4.2.5zM5.8 4.8h3.1l3.4 3.4v.1l-3 3l.5.5l-.7-.5l-3.3-3.4zM4 20h9v-1.5H4zm0-5.5V16h16v-1.5z" />
    </svg>
  );
}
