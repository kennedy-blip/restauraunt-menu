import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { buildPythonStaticSite } from "./scripts/build_py_site.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VIRTUAL_BRIDGE_ID = "virtual:savory-spoon-jinja-bridge";
const RESOLVED_VIRTUAL_BRIDGE_ID = `\0${VIRTUAL_BRIDGE_ID}`;

function pythonJinjaBridgePlugin(): Plugin {
  const distDir = path.resolve(__dirname, "dist");

  return {
    name: "savory-spoon-python-jinja-bridge",
    resolveId(id) {
      if (id === VIRTUAL_BRIDGE_ID) {
        return RESOLVED_VIRTUAL_BRIDGE_ID;
      }
      return null;
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_BRIDGE_ID) {
        return "export {};\n";
      }
      return null;
    },
    closeBundle() {
      buildPythonStaticSite(distDir, __dirname);
    },
  };
}

export default defineConfig({
  plugins: [pythonJinjaBridgePlugin()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: VIRTUAL_BRIDGE_ID,
    },
  },
});
