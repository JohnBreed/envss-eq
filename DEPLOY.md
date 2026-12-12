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
