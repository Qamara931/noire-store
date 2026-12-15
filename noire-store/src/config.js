export const config = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || "",
  get supabaseReady() {
    return Boolean(this.supabaseUrl && this.supabaseAnonKey &&
      !this.supabaseUrl.includes("YOUR_PROJECT_REF") &&
      !this.supabaseAnonKey.includes("YOUR_SUPABASE"));
  }
};
