// Cloudflare Worker som starter påminnelsen to ganger i timen (OPS-03, fra 1.14.0).
//
// GitHub kjører planlagte jobber når det passer GitHub. I desember 2026 ble det én til to kjøringer i
// døgnet i stedet for 48, og de fleste påminnelsene falt bort. Cloudflare starter cron-jobber til tiden.
// Workeren gjør bare én ting: den ber GitHub kjøre .github/workflows/reminder.yml nå (workflow_dispatch).
// Selve påminnelsen kjører fortsatt i GitHub Actions. Service-nøkkelen til Supabase ligger bare der, og
// workeren venter bare på ett svar fra GitHub.
//
// Workeren trenger én hemmelighet, GITHUB_TOKEN: en fine-grained token fra GitHub med tilgang til bare
// dette repoet og bare «Actions: Read and write». Den kan starte kjøringer, men ikke lese hemmelighetene
// eller endre koden. GITHUB_REPO kan settes hvis repoet har et annet navn.
//
// Filen er selvstendig, så den kan limes rett inn i Cloudflare-dashbordet. Se README, «Varsling og påminnelse».

export const DEFAULT_REPO = "nilsrle/fugl-arbeidsliste";
export const WORKFLOW = "reminder.yml";

// Hva som er galt, uten svarteksten fra GitHub og aldri med tokenet.
function hintFor(status) {
  if (status === 401) return "GITHUB_TOKEN er feil eller utløpt. Lag en ny token og lagre den i workeren.";
  if (status === 403 || status === 404) {
    return "Tokenet får ikke starte jobben. Det trenger «Actions: Read and write» på repoet, og GITHUB_REPO må være riktig.";
  }
  if (status === 422) return "GitHub tok ikke imot starten. main må ha reminder.yml fra 1.14.0 eller nyere.";
  return "Prøv igjen neste halvtime.";
}

export async function dispatch(env, fetchImpl = fetch) {
  const token = String(env?.GITHUB_TOKEN || "").trim();
  if (!token) throw new Error("GITHUB_TOKEN mangler i workeren. Ingen påminnelse er startet.");
  const repo = String(env?.GITHUB_REPO || DEFAULT_REPO).trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("GITHUB_REPO skal være eier/repo. Ingen påminnelse er startet.");

  const response = await fetchImpl(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "fugleappen-paminnelse",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    // test = false: en vanlig kjøring som følger tidene familiene har valgt. Aldri testvarsel herfra.
    body: JSON.stringify({ ref: "main", inputs: { test: "false" } }),
  });
  if (!response.ok) throw new Error(`GitHub svarte ${response.status}. ${hintFor(response.status)}`);
  return response.status;
}

export default {
  // Cron Trigger i Cloudflare. En feil gjør kjøringen rød under «Past Cron Events» i dashbordet.
  async scheduled(controller, env) {
    await dispatch(env);
  },
  // Workeren har ingen side. Den svarer 404 hvis noen finner adressen.
  async fetch() {
    return new Response("Ikke funnet", { status: 404 });
  },
};
