-- Grants for telegram_posts (service_role + authenticated need table privileges).
grant all on table public.telegram_posts to service_role;
grant all on table public.telegram_posts to authenticated;
