// The review harness's own build: the app's components, with the database
// client and the session replaced by stubs. Used only by review-shots.mjs.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");

export default defineConfig({
  root: HERE,
  configFile: false,
  define: { __BUILD_SHA__: JSON.stringify("review"), __BUILD_TIME__: JSON.stringify("review") },
  plugins: [react()],
  css: { postcss: ROOT },
  resolve: {
    alias: [
      { find: "@/integrations/supabase/client", replacement: resolve(HERE, "stubs.ts") },
      { find: "@/hooks/useAuth", replacement: resolve(HERE, "stubs.ts") },
      { find: "@", replacement: resolve(ROOT, "src") },
    ],
  },
  server: { host: "127.0.0.1", strictPort: true, fs: { allow: [ROOT] } },
});
