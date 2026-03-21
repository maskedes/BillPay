# Fixes

## External video cards not showing / not playing

### Symptoms

- External videos sometimes did not open correctly from the home screen cards.
- Thumbnails and video links could be broken because the scraper returned relative URLs.

### Root cause

- The `video-finder` Supabase Edge Function scraped `href` / `src` attributes that can be relative paths (for example `"/view_video.php?..."`), but the frontend assumes absolute URLs.
- This caused `externalUrl` and/or `thumbnail` to be invalid when the card linked to `/video/external?...`.

### Fix

- Updated `supabase/functions/video-finder/index.ts` to normalize scraped `url` and `thumbnail` values into absolute URLs.
- Added `toAbsoluteUrl(...)` and applied it to:
  - Pornhub `href` + thumbnail sources
  - XVideos `href` + thumbnail sources
- Hardened Pornhub embed URL generation by stripping extra query/hash parameters from `viewkey`.
- Updated XVideos embed detection to handle both `/video12345` and `/video.<alphanumeric>/...` URL formats.

### Notes

- `403 (Forbidden)` errors for `profiles` / `notifications` are **not caused** by the `video-finder` function.
  They typically mean your hosted database is missing the expected RLS policies/migrations, or the client is not using a valid auth session/keys.

### Files changed

- `supabase/functions/video-finder/index.ts`
- `FIXES.md`
