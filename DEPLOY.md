# eq.envss.com.au - go-live steps (nothing below has been done yet)

Prepared 12 Dec 2026. Local files only; no GitHub repo, DNS, Supabase or Podio change has been made.

1. Supabase (apply supabase_migration.sql, then run the two self-check queries at the bottom of it; both must return no rows).
   Then optionally run seed_equipment_assets.sql (569 codes from the FAM-99 master; keep it out of GitHub - it is in .gitignore).
2. Supabase Auth -> URL Configuration -> add https://eq.envss.com.au/** to Redirect URLs (same Google provider as ENVSS Field; no Google console change).
3. GitHub: create JohnBreed/envss-eq (public, needed for free Pages), push this folder, Settings -> Pages -> deploy from main / root,
   custom domain eq.envss.com.au (the CNAME file already says so), tick Enforce HTTPS once the certificate is issued.
4. Cloudflare DNS (zone envss.com.au, nameservers corey/reza.ns.cloudflare.com): add  CNAME  eq  ->  johnbreed.github.io , proxy status DNS only (grey cloud),
   exactly like field.envss.com.au. Certificate usually issues within minutes to an hour.
5. Test: signed out on a phone -> https://eq.envss.com.au/ENVSS-PMP-84274 shows only the ENVSS landing page; sign in with the envss.com.au Google account -> equipment card.

Local test: python3 test_local.py (Playwright + Chrome, mocked Supabase; 32 checks). Local server mimicking GitHub Pages 404 routing: python3 dev_server.py

## Update 15 Dec 2026 - automatic scan audit + "What it's used for"
Live path: push to main on github.com/JohnBreed/envss-eq -> GitHub Pages (custom domain eq.envss.com.au, DNS-only CNAME in Cloudflare).
Supabase (applied 15 Dec 2026 as migrations eq_02_scan_audit_type_info and eq_03_seed_equipment_type_info, local copies kept out of git):
- every signed-in page open logs an equipment_scan_events row with event_type 'scan' (max one per user per asset per 5 min);
  GPS that arrives late is filled in by an update limited to the scanner's own 'scan' rows and to the location columns only.
- public.equipment_type_info (category, optional item_match regex, title, used_for, typical_methods, notes) drives the
  "What it's used for" card; edit it in the Supabase table editor. No row = card hidden.
Local test: python3 test_local.py (52 checks).

## Update 16 Dec 2026 - Stock Take Mode
Live path unchanged: push to main on github.com/JohnBreed/envss-eq -> GitHub Pages.
Start a session: https://eq.envss.com.au/stocktake (or https://eq.envss.com.au/?stocktake=1, or the "Stock take mode" button on the signed-in home page).
Supabase (applied 16 Dec 2026 as migrations eq_04_stock_take and eq_05_stock_take_views_readonly; local copy supabase_migration_004_stock_take.sql kept out of git):
- public.equipment_stock_take_sessions: one row per session (stock_date, location, started_by_*, started_at, ended_at). Staff read; own insert;
  owner may set ended_at only (column grant). No delete.
- Each counted item = one public.equipment_scan_events row with event_type 'stock_take' and
  payload.stock_take = {session_id, stock_date, location}. Unique per session + asset. Trigger requires a session started by the same user.
- Review views v_equipment_stock_take_sessions (with item_count) and v_equipment_stock_take_items (read-only for staff).
- v_equipment_last_seen and the asset page "Recent scans" exclude stock_take rows. Nothing writes equipment_assets.
Local test: python3 test_local.py (74 checks).
