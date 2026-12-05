// KryssAv — kobling til Supabase.
// Project URL og den offentlige nøkkelen fra Supabase → Project Settings → API Keys.
// Både den nye publishable-nøkkelen (sb_publishable_...) og den eldre anon-nøkkelen (eyJ...) kan ligge her.
// De er ment å være i nettleseren. ALDRI lim inn secret- eller service_role-nøkkelen.
// codeLogin: true viser «Har du fått en kode av en voksen?» på innloggingssiden.
// Slå på Anonymous Sign-Ins i Supabase → Authentication → Sign In / Providers først.
// turnstileSiteKey er den offentlige site key fra Cloudflare → Turnstile. Tom streng slår CAPTCHA av.
// Legg den inn og publiser FØR secret key limes inn i Supabase → Authentication → Attack Protection,
// ellers stopper Supabase all innlogging med e-post og kode. Secret key skal aldri ligge her.
window.KRYSSAV_CONFIG = {
  supabaseUrl: "https://qjkeohhskmhglyeozoxo.supabase.co",
  supabaseAnonKey: "sb_publishable_UveDfzoDHSjepCYntsyW5w_WRDCAaHd",
  codeLogin: true,
  turnstileSiteKey: "0x4AAAAAAGhD04jTkiWrs0W0",
};
