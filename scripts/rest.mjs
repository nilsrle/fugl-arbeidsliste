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

// Loggen fra GitHub Actions er offentlig (FUGL-03). En feil fra Supabase har derfor bare et fast
// operasjonsnavn, HTTP-statusen og en feilkode fra PostgREST eller Postgres, aldri svarteksten,
// spørringen eller nøkkelen. Svaret kan inneholde verdier fra databasen.
export class RestError extends Error {
  constructor(operation, status, code = "", note = "") {
    const detail = [code, note].filter(Boolean).join(", ");
    super(`${operation} → ${status}${detail ? ` (${detail})` : ""}`);
    this.name = "RestError";
    this.operation = operation;
    this.status = status;
    this.code = code;
  }
}

// Bare koder på formen PGRST123 eller fem tegn fra Postgres (42501, 42P01) slipper gjennom.
export function allowedCode(code) {
  const value = String(code || "");
  return /^(?:PGRST\d{3}|[0-9A-Z]{5})$/.test(value) ? value : "";
}

// Lager feilen av et svar som ikke er ok. Leser svarteksten bare for å finne koden.
export async function restFailure(operation, response) {
  let code = "";
  try {
    code = allowedCode(JSON.parse(await response.text())?.code);
  } catch {
    // Svaret var ikke JSON. Da har feilen bare statusen.
  }
  return new RestError(operation, response.status, code);
}

// Leser et svar som skal være JSON. Feilmeldingen fra JSON.parse kan ta med en bit av teksten, så den brukes ikke.
export async function restJson(operation, response) {
  const text = await response.text();
  if (!text) return [];
  try {
    return JSON.parse(text);
  } catch {
    throw new RestError(operation, response.status, "", "svaret var ikke JSON");
  }
}

// Det som kan stå i loggen om en feil. En annen feil enn RestError kan ha data i meldingen,
// så da står bare typen, for eksempel «TypeError».
export function publicError(error) {
  if (error instanceof RestError) return error.message;
  return `Supabase svarte ikke som ventet (${String(error?.name || "Error").replace(/[^A-Za-z]/g, "") || "Error"}).`;
}

// En kort forklaring på norsk når Supabase svarer med feil. Loggen er offentlig, så den har
// bare hva som er galt og hva som må gjøres, aldri nøkkelen eller data fra familiene.
export function restErrorHint(message) {
  const text = String(message instanceof Error ? publicError(message) : message || "");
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
