import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Request-scoped Supabase client for Server Components.
 *
 * The singleton in `supabase.ts` is a browser client: it holds no request
 * cookies, so `auth.getUser()` called from a server component resolves to the
 * anonymous user. This helper forwards the incoming request's cookies instead,
 * which is what makes server-side auth checks (ownership, premium gating)
 * reflect the signed-in user.
 *
 * Only call this from Server Components, Server Actions, and Route Handlers.
 * Client components must keep using the `supabase` singleton.
 *
 * Cookie writes are omitted on purpose — rendering a page cannot reliably set
 * cookies in the App Router. Token refresh is handled by the client singleton.
 */
export function createServerSupabaseClient() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {
          // No-op: see note above. The client-side singleton persists sessions.
        },
      },
    }
  );
}
