/* Public client config only (same Supabase project + publishable/anon key as ENVSS Field). Never put service_role here. */
window.EQ_CONFIG = {
  supabaseUrl: "https://luyprcmjyruznluboyms.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1eXByY21qeXJ1em5sdWJveW1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA0MDY1MjcsImV4cCI6MjEwNTk4MjUyN30.KXAKx97ceIAsdfmiKpORwGrBI1SpGOAUto-FryayjvE",
  allowedDomain: "envss.com.au",
  fieldAppUrl: "https://field.envss.com.au/field.html",   /* #scan=<serial> deep link exists on feat/scan-to-open (unreleased) */
  photoBucket: "equipment-scans",
  /* Known sites for the scan log / "Last seen" display (16 Dec 2026). Display only: nothing stored is changed.
     A scan whose recorded GPS point is within radiusM of a site shows "Tagged in at <name>" instead of coordinates.
     To add a site, add another { name, address, lat, lng } line. radiusM is optional per site (defaults to siteRadiusM). */
  siteRadiusM: 75,
  knownSites: [
    { name: "Burswood workshop", address: "39 Stiles Ave, Burswood WA 6100", lat: -31.958369972165, lng: 115.902229974001 },
    { name: "office", address: "10 Bermondsey Street, West Leederville WA 6007", lat: -31.941999989535, lng: 115.841980015785 }
  ]
};
