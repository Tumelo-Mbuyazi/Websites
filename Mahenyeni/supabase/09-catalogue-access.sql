-- The storefront reads through the validated shop API. The four original
-- tables already had row security. Make the browser restrictions explicit.
begin;
revoke all on mahenyeni.departments, mahenyeni.products, mahenyeni.variants,
  mahenyeni.gallery from public, anon, authenticated;

create policy block_browser_reads on mahenyeni.departments as restrictive
  for all to anon, authenticated using (false) with check (false);
create policy block_browser_reads on mahenyeni.products as restrictive
  for all to anon, authenticated using (false) with check (false);
create policy block_browser_reads on mahenyeni.variants as restrictive
  for all to anon, authenticated using (false) with check (false);
create policy block_browser_reads on mahenyeni.gallery as restrictive
  for all to anon, authenticated using (false) with check (false);
commit;
