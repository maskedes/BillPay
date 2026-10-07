import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SOFT_404_QUERIES = ['4K', 'Threesome', 'Big Ass'];
const SOFT_404_CATEGORIES = ['Photos', 'Premium', 'Amateur'];

export function middleware(request: NextRequest) {
  const { searchParams, pathname } = request.nextUrl;

  // Only handle the root path with a query parameter
  if (pathname === '/') {
    const q = searchParams.get('q');
    const category = searchParams.get('category');
    
    if (q && SOFT_404_QUERIES.includes(decodeURIComponent(q))) {
      // Permanent redirect to the homepage
      return NextResponse.redirect(new URL('/', request.url), 301);
    }
    
    if (category && SOFT_404_CATEGORIES.includes(decodeURIComponent(category))) {
      // Permanent redirect to the homepage for low-quality category pages
      return NextResponse.redirect(new URL('/', request.url), 301);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/',
};
