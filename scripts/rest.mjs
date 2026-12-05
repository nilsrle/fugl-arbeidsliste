// Små hjelpere for scripts/remind.mjs, testet i scripts/rest.test.mjs.

// Adressen til REST-API-et. SUPABASE_URL skal være Project URL, for eksempel https://xxxx.supabase.co.
// Har noen limt inn adressen med /rest/v1/ til slutt, slik den står under Data API, virker den likevel.
export function restBase(projectUrl) {
  const base = String(projectUrl || "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/rest\/v1$/i, "");
  return base ? `${base}/rest/v1` : "";
}

// En kort forklaring på norsk når Supabase svarer med feil. Loggen er offentlig, så den har
// bare hva som er galt og hva som må gjøres, aldri nøkkelen eller data fra familiene.
export function restErrorHint(message) {
  const text = String(message || "");
  if (/PGRST125|Invalid path/i.test(text)) {
    return "Adressen i SUPABASE_URL ser feil ut. Den skal være Project URL fra Supabase, for eksempel https://xxxx.supabase.co.";
  }
  if (/→ 401\b|Invalid API key|No API key|JWSError|PGRST301/i.test(text)) {
    return "Supabase avviste nøkkelen. SUPABASE_SERVICE_ROLE_KEY skal være secret-nøkkelen (sb_secret_...) eller service_role, ikke den offentlige nøkkelen.";
  }
  if (/42501|permission denied/i.test(text)) {
    return "Service-nøkkelen får ikke lese tabellene. Kjør hele supabase/schema.sql på nytt i Supabase → SQL Editor. Sjekk også at SUPABASE_SERVICE_ROLE_KEY er secret- eller service_role-nøkkelen.";
  }
  if (/42P01|42703|42883|PGRST202|PGRST204|PGRST205|does not exist|schema cache/i.test(text)) {
    return "Databasen er ikke oppdatert. Kjør hele supabase/schema.sql på nytt i Supabase → SQL Editor.";
  }
  return "";
}
