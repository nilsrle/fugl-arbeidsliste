// Fugleappen — kobling til Supabase.
// Project URL og den offentlige nøkkelen fra Supabase → Project Settings → API Keys.
// Både den nye publishable-nøkkelen (sb_publishable_...) og den eldre anon-nøkkelen (eyJ...) kan ligge her.
// De er ment å være i nettleseren. ALDRI lim inn secret- eller service_role-nøkkelen.
// codeLogin: true viser «Har du fått en kode av en voksen?» på innloggingssiden.
// Slå på Anonymous Sign-Ins i Supabase → Authentication → Sign In / Providers først.
window.FUGL_CONFIG = {
  supabaseUrl: "https://qjkeohhskmhglyeozoxo.supabase.co",
  supabaseAnonKey: "sb_publishable_UveDfzoDHSjepCYntsyW5w_WRDCAaHd",
  codeLogin: false,
};
