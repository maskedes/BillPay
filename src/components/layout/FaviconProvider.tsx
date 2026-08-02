'use client';

import { useEffect } from 'react';
import { generateFavicon } from '@/lib/faviconGenerator';

/**
 * FaviconProvider — Drop this into your root layout to
 * programmatically generate the Lumina favicon on page load.
 *
 * Renders nothing to the DOM.
 */
export default function FaviconProvider() {
  useEffect(() => {
    generateFavicon(128);
  }, []);

  return null;
}
