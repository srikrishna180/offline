// Loads .env for local dev and scripts. On Vercel the variables come from the
// project settings and there is no .env file, so this is a no-op there.
try {
  process.loadEnvFile();
} catch {}
