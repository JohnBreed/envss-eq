/* Public client config only (same Supabase project + publishable/anon key as ENVSS Field). Never put service_role here. */
window.EQ_CONFIG = {
  supabaseUrl: "https://luyprcmjyruznluboyms.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1eXByY21qeXJ1em5sdWJveW1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA0MDY1MjcsImV4cCI6MjEwNTk4MjUyN30.KXAKx97ceIAsdfmiKpORwGrBI1SpGOAUto-FryayjvE",
  allowedDomain: "envss.com.au",
  fieldAppUrl: "https://field.envss.com.au/field.html",   /* #scan=<serial> deep link exists on feat/scan-to-open (unreleased) */
  photoBucket: "equipment-scans"
};
